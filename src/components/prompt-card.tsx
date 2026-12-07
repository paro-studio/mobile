import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useRecyclingState } from '@shopify/flash-list';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { PromptImage } from '@/components/prompt-image';
import { ToolBadge } from '@/components/tool-badge';
import { Duration, FontSize, Fonts, Radius, Spacing, MaxFontScale } from '@/constants/theme';
import { useCardLike } from '@/hooks/use-card-like';
import { useCopyPrompt } from '@/hooks/use-copy-prompt';
import { useTheme } from '@/hooks/use-theme';
import { DEFAULT_RATIO, knownRatio, rememberRatio } from '@/lib/image-ratios';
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
 * known once the image loads. It is remembered from then on (lib/image-ratios),
 * so a card only settles once, the first time it is seen. A dimensions column
 * on the table is the real fix and needs a web migration.
 */
export function PromptCard({ prompt, onPress }: { prompt: FeedPrompt; onPress?: () => void }) {
  const colors = useTheme();
  const reduceMotion = useReducedMotion();
  const { copy, state: copyState } = useCopyPrompt();
  const like = useCardLike(prompt);

  // A quick pop when liking. Reanimated skips it when the phone's "Remove
  // animations" setting is on.
  const heartScale = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.get() }] }));
  const popHeart = () => {
    heartScale.set(withSequence(withTiming(1.3, { duration: 110 }), withSpring(1)));
  };
  const openActions = () =>
    router.push({ pathname: '/prompt-actions/[id]', params: { id: prompt.id } });
  // Keyed to the prompt: FlashList reuses cards for other prompts, and a reused
  // card must not keep the previous prompt's shape until its own image loads.
  const [aspectRatio, setAspectRatio] = useRecyclingState(
    () => knownRatio(prompt.id) ?? DEFAULT_RATIO,
    [prompt.id]
  );

  return (
    <Pressable
      onPress={onPress}
      // Long press for quick actions: copy, save, share, and more.
      onLongPress={() => {
        Haptics.selectionAsync();
        openActions();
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
        prompt.ratingAverage !== null && `rated ${prompt.ratingAverage.toFixed(1)} out of 5`,
      ]
        .filter(Boolean)
        .join(', ')}>
      <View>
        <PromptImage
          imageUrl={prompt.imageUrl}
          style={[styles.image, { aspectRatio, backgroundColor: colors.secondary }]}
          contentFit="cover"
          transition={reduceMotion ? 0 : Duration.fast}
          recyclingKey={prompt.id}
          onLoad={({ source }) => {
            if (source?.width && source?.height) {
              setAspectRatio(rememberRatio(prompt.id, source.width, source.height));
            }
          }}
        />

        {/* Copy, on the image: the one action a card is for. More options
            sit beside the title, off the picture. */}
        <Pressable
          onPress={() => copy(prompt.id)}
          disabled={copyState === 'copying'}
          hitSlop={6}
          style={[styles.overlayButton, styles.overlayLeft]}
          accessibilityRole="button"
          accessibilityLabel={copyState === 'copied' ? 'Copied' : `Copy the prompt for ${prompt.title}`}>
          {copyState === 'copying' ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name={copyState === 'copied' ? 'checkmark' : 'copy-outline'} size={16} color="#fff" />
          )}
        </Pressable>
      </View>

      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
          {prompt.title}
        </Text>
        <Pressable
          onPress={openActions}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
          style={styles.more}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${prompt.title}`}>
          <Ionicons name="ellipsis-vertical" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>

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

      {/* Copies, likes and the rating: the numbers that say whether a prompt
          works. Views are on the prompt page, there is no room here. The heart
          is styled as a control (larger, in the text color, red when liked) so
          it does not read as just another number. Copying has its own button
          on the image, so the copy count stays a quiet statistic. The rating
          sits apart on the right, and only once someone has rated. A count
          of 0 is left out too, the heart staying as the control: most
          prompts are new, and a column of zeros made the feed look empty. */}
      <View style={styles.stats}>
        <View style={styles.statsLeft}>
          {prompt.copyCount > 0 && (
            <Stat icon="copy-outline" value={prompt.copyCount} color={colors.mutedForeground} />
          )}
          <Pressable
            onPress={() => {
              if (!like.liked) popHeart();
              like.toggle();
            }}
            hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }}
            style={styles.like}
            accessibilityRole="button"
            accessibilityLabel={`${like.liked ? 'Unlike' : 'Like'}, ${prompt.likeCount} ${prompt.likeCount === 1 ? 'like' : 'likes'}`}
            accessibilityState={{ selected: like.liked }}>
            <Animated.View style={heartStyle}>
              <Ionicons
                name={like.liked ? 'heart' : 'heart-outline'}
                size={17}
                color={like.liked ? colors.destructive : colors.foreground}
              />
            </Animated.View>
            {prompt.likeCount > 0 && (
              <Text
                style={[
                  styles.meta,
                  styles.number,
                  { color: like.liked ? colors.destructive : colors.mutedForeground },
                ]}
                maxFontSizeMultiplier={MaxFontScale.tight}>
                {prompt.likeCount.toLocaleString()}
              </Text>
            )}
          </Pressable>
        </View>

        {prompt.ratingAverage !== null && (
          <View style={styles.stat} accessibilityLabel={`Rated ${prompt.ratingAverage.toFixed(1)} out of 5`}>
            <Ionicons name="star" size={14} color={colors.goldInk} />
            <Text
              style={[styles.rating, styles.number, { color: colors.goldInk }]}
              maxFontSizeMultiplier={MaxFontScale.tight}>
              {prompt.ratingAverage.toFixed(1)}
            </Text>
          </View>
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
  overlayButton: {
    position: 'absolute',
    top: Spacing.sm,
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayLeft: {
    left: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  more: {
    // Lines the dots up with the first line of the title.
    paddingTop: 2,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.base,
    lineHeight: 19,
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: 4,
    marginTop: 10,
  },
  statsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rating: {
    fontFamily: Fonts.sansSemibold,
    fontSize: 14,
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
