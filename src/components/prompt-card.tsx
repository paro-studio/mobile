import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ToolBadge } from '@/components/tool-badge';
import { Duration, FontSize, Fonts, Radius, Spacing, MaxFontScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedPrompt } from '@/services/prompts';

/** Instagram's verified blue, the same as web's VerifiedBadge. */
const VERIFIED_BLUE = '#0095F6';

/**
 * A feed card, laid out like web's PromptCard on a phone: the image, a serif
 * title, the creator and tool on one line, then the counts.
 *
 * The counts come with the prompt row itself, kept current by the database
 * (web #140), so showing them costs no extra requests.
 *
 * Natural aspect ratios are what make the masonry read as a gallery rather than
 * a timeline, but `prompts` stores no width or height, so the ratio is only
 * known once the image loads and the grid shifts a little on first paint. A
 * dimensions column on the table is the real fix and needs a web migration.
 */
export function PromptCard({ prompt, onPress }: { prompt: FeedPrompt; onPress?: () => void }) {
  const colors = useTheme();
  const reduceMotion = useReducedMotion();
  const [aspectRatio, setAspectRatio] = useState(0.8);

  return (
    <Pressable
      onPress={onPress}
      // Long press for quick actions: copy, save, share, and more.
      onLongPress={() => {
        Haptics.selectionAsync();
        router.push({ pathname: '/prompt-actions/[id]', params: { id: prompt.id } });
      }}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}
      accessibilityRole="button"
      accessibilityHint="Long press for quick actions"
      accessibilityLabel={[
        prompt.title,
        prompt.creator && `by ${prompt.creator.displayName}`,
        prompt.aiTool,
        `${prompt.copyCount} ${prompt.copyCount === 1 ? 'copy' : 'copies'}`,
        `${prompt.likeCount} ${prompt.likeCount === 1 ? 'like' : 'likes'}`,
        prompt.ratingAverage !== null ? `rated ${prompt.ratingAverage.toFixed(1)} out of 5` : 'not rated',
      ]
        .filter(Boolean)
        .join(', ')}>
      <Image
        source={{ uri: prompt.imageUrl }}
        style={[styles.image, { aspectRatio, backgroundColor: colors.secondary }]}
        contentFit="cover"
        transition={reduceMotion ? 0 : Duration.fast}
        recyclingKey={prompt.id}
        onLoad={({ source }) => {
          if (source?.width && source?.height) {
            setAspectRatio(source.width / source.height);
          }
        }}
      />

      <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
        {prompt.title}
      </Text>

      <View style={styles.row}>
        {prompt.creator && (
          <>
            {/* Its own tap target, so the name opens the profile and the rest
                of the card opens the prompt. */}
            <Pressable
              onPress={() =>
                router.push({ pathname: '/profile/[id]', params: { id: prompt.userId } })
              }
              hitSlop={{ top: 8, bottom: 8 }}
              style={styles.creator}
              accessibilityRole="link"
              accessibilityLabel={`${prompt.creator.displayName}, open profile`}>
              <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1} maxFontSizeMultiplier={MaxFontScale.tight}>
                {prompt.creator.displayName}
              </Text>
              {prompt.creator.verified && (
                <Ionicons name="checkmark-circle" size={13} color={VERIFIED_BLUE} />
              )}
            </Pressable>
            <Text style={[styles.meta, { color: colors.border }]} maxFontSizeMultiplier={MaxFontScale.tight}>•</Text>
          </>
        )}
        <ToolBadge tool={prompt.aiTool} color={colors.mutedForeground} />
      </View>

      {/* Copies, likes and accuracy: the three numbers that say whether a prompt
          works. Views are on the prompt page, there is no room for four here. */}
      <View style={[styles.row, styles.stats]}>
        <Stat icon="copy-outline" value={prompt.copyCount} color={colors.mutedForeground} />
        <Stat icon="heart-outline" value={prompt.likeCount} color={colors.mutedForeground} />
        {prompt.ratingAverage !== null ? (
          <View style={styles.stat}>
            <Ionicons name="star" size={13} color={colors.gold} />
            <Text style={[styles.meta, styles.number, { color: colors.gold }]} maxFontSizeMultiplier={MaxFontScale.tight}>
              {prompt.ratingAverage.toFixed(1)}
            </Text>
          </View>
        ) : (
          // Said out loud rather than hidden, as on web: an invitation to rate.
          <Text style={[styles.meta, { color: colors.mutedForeground }]} maxFontSizeMultiplier={MaxFontScale.tight}>Not rated</Text>
        )}
      </View>
    </Pressable>
  );
}

function Stat({
  icon,
  value,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={[styles.meta, styles.number, { color }]} maxFontSizeMultiplier={MaxFontScale.tight}>{value.toLocaleString()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.base,
  },
  image: {
    width: '100%',
    borderRadius: Radius.card,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.base,
    lineHeight: 19,
    marginTop: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.xs,
  },
  creator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    minWidth: 0,
  },
  stats: {
    columnGap: 10,
    rowGap: 2,
    flexWrap: 'wrap',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    flexShrink: 1,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
});
