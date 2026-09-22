import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedPrompt } from '@/services/prompts';

/**
 * A feed card. The image is the advertisement, the counts are the evidence.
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
      accessibilityLabel={`${prompt.title}, ${prompt.aiTool}, ${prompt.copyCount} copies`}>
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

      <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
        {prompt.aiTool}
      </Text>

      <Text style={[styles.meta, { color: colors.mutedForeground }]}>
        {prompt.copyCount} {prompt.copyCount === 1 ? 'copy' : 'copies'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.base,
    gap: 2,
  },
  image: {
    width: '100%',
    borderRadius: Radius.base,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.base,
    marginTop: Spacing.sm,
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
});
