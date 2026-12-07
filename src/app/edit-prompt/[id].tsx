import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { dialog } from '@/components/dialog';
import { Message } from '@/components/message';
import { PromptForm, type PromptFormValues } from '@/components/prompt-form';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { profileQueryKey, useAuth } from '@/hooks/use-auth';
import { canPost, isCreatorRefusal } from '@/lib/creators';
import { useTheme } from '@/hooks/use-theme';
import { EditLimitError, getPromptDraft, updatePrompt } from '@/services/prompts';
import { deletePromptImage, ImageTooLargeError, uploadPromptImage } from '@/services/storage';

/**
 * Edit your own prompt. Loads the prompt text, which only the owner can read,
 * into the same form as Create.
 *
 * A replaced image is uploaded first, then the row is saved. If saving fails
 * the new image is deleted; if it succeeds the old one is. Either way no file
 * is left behind, and a cleanup failure never turns a good save into an error.
 */
export default function EditPromptScreen() {
  const colors = useTheme();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const draft = useQuery({
    queryKey: ['prompt-draft', id],
    queryFn: () => getPromptDraft(id),
    // The text is private to the owner; do not keep it around after leaving.
    gcTime: 0,
  });

  const save = useMutation({
    // Try now even if the phone looks offline, and fail with a message,
    // rather than wait silently behind a spinner for a connection.
    networkMode: 'always',
    mutationFn: async ({ image, ...values }: PromptFormValues) => {
      const oldUrl = draft.data!.imageUrl;
      const imageUrl = image ? await uploadPromptImage(user!.id, image) : oldUrl;
      try {
        await updatePrompt(id, { ...values, imageUrl });
      } catch (error) {
        if (imageUrl !== oldUrl) await deletePromptImage(imageUrl);
        throw error;
      }
      if (imageUrl !== oldUrl) await deletePromptImage(oldUrl);
    },
    onSuccess: () => {
      for (const queryKey of [['prompt', id], ['prompts', 'feed'], ['creator-prompts'], ['library']]) {
        queryClient.invalidateQueries({ queryKey });
      }
      router.back();
    },
    onError: (error, { image }) => {
      console.warn('Edit failed', JSON.stringify(error), error);
      // Only a new picture needs creator access; words and tags never do.
      if (image && isCreatorRefusal(error)) {
        void queryClient.invalidateQueries({ queryKey: profileQueryKey(user?.id) });
        dialog.alert("Can't change the picture", "Only Paro creators can change a prompt's picture. You can still edit its words and tags.");
        return;
      }
      dialog.alert(
        error instanceof EditLimitError ? 'Daily limit reached' : 'Could not save',
        error instanceof ImageTooLargeError || error instanceof EditLimitError || __DEV__
          ? error.message
          : 'Something went wrong. Please try again.'
      );
    },
  });

  const header = (
    <View style={[styles.header, { borderBottomColor: colors.border }]}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
        <Text style={[styles.cancel, { color: colors.mutedForeground }]}>Cancel</Text>
      </Pressable>
      <Text style={[styles.title, { color: colors.foreground }]}>Edit prompt</Text>
      <View style={styles.spacer} />
    </View>
  );

  if (draft.data && draft.data.userId !== user?.id) {
    return (
      <Screen bottom>
        {header}
        <Message title="Not your prompt" body="Only the person who posted a prompt can edit it." />
      </Screen>
    );
  }

  return (
    <Screen bottom>
      {header}
      {draft.data ? (
        <PromptForm
          initial={draft.data}
          existingImageUrl={draft.data.imageUrl}
          // Someone who is no longer a creator keeps their prompts and can
          // fix the words, but cannot put up a new picture.
          imageLocked={!canPost(profile)}
          submitLabel="Save changes"
          busy={save.isPending}
          onSubmit={(values) => save.mutate(values)}
        />
      ) : draft.error ? (
        <Message
          title="Could not load this prompt"
          body="Check your connection and try again."
          action={{ label: 'Try again', onPress: () => draft.refetch() }}
        />
      ) : (
        <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    width: 60,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  spacer: {
    width: 60,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
});
