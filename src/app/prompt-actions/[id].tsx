import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useCopyPrompt } from '@/hooks/use-copy-prompt';
import { usePromptSocial } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import { findCard } from '@/lib/card-cache';
import { sharePrompt } from '@/lib/share';
import { getPrompt } from '@/services/prompts';

/**
 * Quick actions for a card, opened by a long press: copy, save, share, view
 * the creator, then report, or edit on your own prompt.
 *
 * Anything that goes to another screen closes this sheet first, so sheets
 * never stack. Save sends the state wanted, like everywhere else.
 */
export default function PromptActionsSheet() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: prompt, error, isPending } = useQuery({
    queryKey: ['prompt', id],
    queryFn: () => getPrompt(id),
    placeholderData: () => findCard(queryClient, id),
  });
  const { social, toggleSave } = usePromptSocial(id);
  const { copy, state: copyState } = useCopyPrompt();

  const close = () => router.canGoBack() && router.back();
  const closeThen = (href: Href) => {
    close();
    router.push(href);
  };
  const signInFor = (reason: string) => closeThen({ pathname: '/sign-in', params: { reason } });

  if (!prompt) {
    // Null is "deleted"; an error is a failed load. Both get words, not a
    // spinner that never ends.
    const gone = prompt === null;
    return (
      <View style={[styles.sheet, styles.loading, { backgroundColor: colors.background }]}>
        {isPending && !gone ? (
          <ActivityIndicator color={colors.mutedForeground} />
        ) : (
          <Text style={[styles.unavailable, { color: colors.mutedForeground }]}>
            {gone || !error ? 'This prompt is no longer available.' : 'Could not load this prompt. Check your connection.'}
          </Text>
        )}
      </View>
    );
  }

  const isOwn = user?.id === prompt.userId;
  const saved = social?.saved ?? false;

  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.base },
      ]}>
      <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
        {prompt.title}
      </Text>

      <Row
        icon={copyState === 'copied' ? 'checkmark' : 'copy-outline'}
        label={copyState === 'copied' ? 'Copied' : 'Copy prompt'}
        busy={copyState === 'copying'}
        onPress={async () => {
          if (!user) return signInFor('copy');
          if (await copy(prompt.id)) setTimeout(close, 600);
        }}
      />
      <Row
        icon={saved ? 'bookmark' : 'bookmark-outline'}
        label={saved ? 'Remove from Library' : 'Save to Library'}
        onPress={() => (user ? toggleSave() : signInFor('save'))}
      />
      <Row
        icon="share-outline"
        label="Share"
        onPress={() => {
          close();
          sharePrompt({ id: prompt.id, title: prompt.title }).catch(() => {});
        }}
      />
      {prompt.creator && !isOwn && (
        <Row
          icon="person-circle-outline"
          label={`View ${prompt.creator.displayName}`}
          onPress={() => closeThen({ pathname: '/profile/[id]', params: { id: prompt.userId } })}
        />
      )}
      {isOwn ? (
        <Row
          icon="create-outline"
          label="Edit"
          onPress={() => closeThen({ pathname: '/edit-prompt/[id]', params: { id: prompt.id } })}
        />
      ) : (
        <Row
          icon="flag-outline"
          label="Report"
          destructive
          onPress={() =>
            user ? closeThen({ pathname: '/report/[id]', params: { id: prompt.id } }) : signInFor('report')
          }
        />
      )}
    </View>
  );
}

function Row({
  icon,
  label,
  onPress,
  destructive,
  busy,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  busy?: boolean;
}) {
  const colors = useTheme();
  const color = destructive ? colors.destructive : colors.foreground;

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.secondary }]}
      accessibilityRole="button">
      {busy ? <ActivityIndicator color={color} /> : <Ionicons name={icon} size={22} color={color} />}
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },
  unavailable: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    textAlign: 'center',
    paddingHorizontal: Spacing.base,
  },
  loading: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    borderRadius: 8,
  },
  rowLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
});
