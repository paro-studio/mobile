import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BecomeCreator } from '@/components/become-creator';
import { dialog } from '@/components/dialog';
import { GoogleSignInButton } from '@/components/google-sign-in';
import { Message } from '@/components/message';
import { PostingTerms } from '@/components/posting-terms';
import { PromptForm, type PromptFormValues } from '@/components/prompt-form';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { profileQueryKey, useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import {
  createPrompt,
  DAILY_UPLOAD_LIMIT,
  DailyLimitError,
  getUploadsLeft,
} from '@/services/prompts';
import { canPost, CREATOR_REFUSAL, isCreatorRefusal } from '@/lib/creators';
import { clearDraft } from '@/lib/drafts';
import { getLastTool, setLastTool } from '@/lib/last-tool';
import { offerNotifications } from '@/lib/notifications';
import { acceptTerms, hasAcceptedTerms } from '@/lib/terms';
import { deletePromptImage, ImageTooLargeError, uploadPromptImage } from '@/services/storage';

/**
 * Post a prompt, for creators and verified accounts. Everyone else sees how to
 * become a creator instead. The database has the final say on who may post.
 *
 * The order matters: upload the image, create the prompt
 * straight away, and delete the image if creating the prompt fails. Prompt
 * images are capped at the user's prompt count plus 5, so orphaned files from
 * failed attempts would soon block uploads altogether.
 */
export default function CreateScreen() {
  const colors = useTheme();
  const { user, profile, profileError, refetchProfile } = useAuth();
  const queryClient = useQueryClient();

  // Being made a creator, or losing it, happens on the server while the app is
  // open. The profile was loaded once per sign in, so a new creator kept seeing
  // Apply until they restarted. Checking again each time the tab opens is one
  // small request.
  const userId = user?.id;
  useFocusEffect(
    useCallback(() => {
      if (userId) void queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
    }, [queryClient, userId])
  );

  return (
    <Screen>
      <View style={styles.header}>
        <ScreenTitle>Create</ScreenTitle>
      </View>
      {user ? (
        profile ? (
          canPost(profile) ? (
            <CreateForm userId={user.id} verified={profile.verified} />
          ) : (
            <BecomeCreator />
          )
        ) : profileError ? (
          <Message
            title="Could not load your account"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: refetchProfile }}
          />
        ) : (
          <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
        )
      ) : (
        <Message
          icon="add-circle-outline"
          title="Share your own prompts"
          body="Sign in to post as a Paro creator, or to apply to become one.">
          <GoogleSignInButton />
        </Message>
      )}
    </Screen>
  );
}

function CreateForm({ userId, verified }: { userId: string; verified: boolean }) {
  const colors = useTheme();
  const queryClient = useQueryClient();
  // Remounting the form is the simplest way to clear it after a post.
  const [formKey, setFormKey] = useState(0);

  const allowance = useQuery({
    queryKey: ['uploads-left', userId],
    queryFn: () => getUploadsLeft(userId, verified),
  });

  // The rules are accepted once before a first post. Undefined while it is
  // being read from the phone, so the form does not flash in first.
  const terms = useQuery({
    queryKey: ['terms-accepted', userId],
    queryFn: () => hasAcceptedTerms(userId),
    staleTime: Infinity,
  });

  // The tool from the last post, so the form starts with it picked.
  const lastTool = useQuery({
    queryKey: ['last-tool', userId],
    queryFn: () => getLastTool(userId),
    staleTime: Infinity,
  });

  const post = useMutation({
    // Try now even if the phone looks offline, and fail with a message,
    // rather than wait silently behind a spinner for a connection.
    networkMode: 'always',
    mutationFn: async ({ image, ...draft }: PromptFormValues) => {
      const imageUrl = await uploadPromptImage(userId, image!);
      try {
        return await createPrompt(userId, { ...draft, imageUrl });
      } catch (error) {
        await deletePromptImage(imageUrl);
        throw error;
      }
    },
    onSuccess: async (id, { aiTool }) => {
      await setLastTool(userId, aiTool);
      queryClient.setQueryData(['last-tool', userId], aiTool);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Before the form remounts, or it would load the draft straight back.
      await clearDraft(userId);
      for (const queryKey of [['prompts', 'feed'], ['creator-prompts', userId], ['creator', userId]]) {
        queryClient.invalidateQueries({ queryKey });
      }
      setFormKey((key) => key + 1);
      router.push({ pathname: '/prompt/[id]', params: { id } });
      // Having just posted is when "tell me who likes it" means something.
      void offerNotifications('posted');
    },
    onError: (error) => {
      console.warn('Post failed', JSON.stringify(error), error);
      // The daily limit and an oversized image are the user's to act on, so
      // their own message is shown. Anything else gets a plain one.
      if (isCreatorRefusal(error)) {
        // Load the account again, so the screen switches to Apply if posting
        // really is off for it now.
        void queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
        dialog.alert(CREATOR_REFUSAL.title, CREATOR_REFUSAL.body);
        return;
      }
      const explained = error instanceof DailyLimitError || error instanceof ImageTooLargeError;
      dialog.alert(
        error instanceof DailyLimitError ? 'Daily limit reached' : 'Could not post',
        explained || __DEV__
          ? error.message
          : 'Something went wrong. Check your connection and try again.'
      );
    },
    // Whatever happened, the count may have moved.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['uploads-left', userId] }),
  });

  if (terms.data === undefined || lastTool.isPending) {
    return <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />;
  }

  if (!terms.data) {
    return (
      <PostingTerms
        onAgree={() => {
          queryClient.setQueryData(['terms-accepted', userId], true);
          void acceptTerms(userId);
        }}
      />
    );
  }

  if (allowance.data === 0) {
    return (
      <Message
        icon="time-outline"
        title="Daily limit reached"
        body={`You've posted ${DAILY_UPLOAD_LIMIT} prompts today. You can post again after midnight UTC. Deleting a prompt does not give the slot back.`}
      />
    );
  }

  return (
    <PromptForm
      key={formKey}
      draftFor={userId}
      initial={lastTool.data ? { aiTool: lastTool.data } : undefined}
      submitLabel="Post prompt"
      busy={post.isPending}
      onSubmit={(values) => post.mutate(values)}
      notice={<Allowance left={allowance.data} />}
    />
  );
}

function Allowance({ left }: { left: number | undefined }) {
  const colors = useTheme();
  if (left === undefined) return null;

  return (
    <View style={[styles.allowance, { backgroundColor: colors.secondary }]}>
      <Ionicons
        name={left === Infinity ? 'checkmark-circle' : 'time-outline'}
        size={16}
        color={left === Infinity ? '#0095F6' : colors.mutedForeground}
      />
      <Text style={[styles.allowanceText, { color: colors.secondaryForeground }]}>
        {left === Infinity
          ? 'Verified creator, no daily limit'
          : `${left} of ${DAILY_UPLOAD_LIMIT} posts left today`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: Spacing.xxl,
  },
  header: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  allowance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.base,
  },
  allowanceText: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
});
