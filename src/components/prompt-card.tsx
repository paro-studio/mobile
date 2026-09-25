import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ToolBadge } from '@/components/tool-badge';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedPrompt } from '@/services/prompts';

/** Instagram's verified blue, the same as web's VerifiedBadge. */
const VERIFIED_BLUE = '#0095F6';

/**
 * A feed card, laid out like web's PromptCard on a phone: the image, a serif
 * title, the creator and tool on one line, then the counts.
 *
 * Web also shows likes and a rating here, but both are counted in the app from
 * other tables (web #96), so they wait until that is solved in the database.
 * Like, share and the options menu arrive with accounts.
 *
 * Natural aspect ratios are what make the masonry read as a gallery rather than
 * a timeline, but `prompts` stores no width or height, so the ratio is only
 * known once the image loads and the grid shifts a little on first paint. A
 * dimensions column on the table is the real fix and needs a web migration.
 */
export function PromptCard({ prompt, onPress }: { prompt: FeedPrompt; onPress?: () => void }) {
  const colors = useTheme();
  const [aspectRatio, setAspectRatio] = useState(0.8);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={[
        prompt.title,
        prompt.creator && `by ${prompt.creator.displayName}`,
        prompt.aiTool,
        `${prompt.copyCount} ${prompt.copyCount === 1 ? 'copy' : 'copies'}`,
      ]
        .filter(Boolean)
        .join(', ')}>
      <Image
        source={{ uri: prompt.imageUrl }}
        style={[styles.image, { aspectRatio, backgroundColor: colors.secondary }]}
        contentFit="cover"
        transition={180}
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
              <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                {prompt.creator.displayName}
              </Text>
              {prompt.creator.verified && (
                <Ionicons name="checkmark-circle" size={13} color={VERIFIED_BLUE} />
              )}
            </Pressable>
            <Text style={[styles.meta, { color: colors.border }]}>•</Text>
          </>
        )}
        <ToolBadge tool={prompt.aiTool} color={colors.mutedForeground} />
      </View>

      <View style={[styles.row, styles.stats]}>
        <Stat icon="eye-outline" value={prompt.viewCount} color={colors.mutedForeground} />
        <Stat icon="copy-outline" value={prompt.copyCount} color={colors.mutedForeground} />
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
      <Text style={[styles.meta, styles.number, { color }]}>{value.toLocaleString()}</Text>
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
    gap: Spacing.md,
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
