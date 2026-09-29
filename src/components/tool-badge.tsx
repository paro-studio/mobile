import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Fonts, FontSize, MaxFontScale } from '@/constants/theme';

/**
 * How each AI tool is shown on a card, following web's AiToolBadge.
 *
 * Keys are the exact strings stored in `prompts.ai_tool`. A key that stops
 * matching falls through to the neutral treatment, it does not break.
 *
 * Web draws the OpenAI, Meta and Adobe marks as inline SVG. There is no SVG
 * library here yet, so every tool without an emoji gets the sparkle and leans
 * on its label, which is why the label is never dropped.
 */
const PRESENTATION: Record<string, { label: string; emoji?: string }> = {
  'NANO BANANA (Gemini)': { label: 'Nano Banana', emoji: '🍌' },
  'DALL-E 3 (ChatGPT)': { label: 'DALL·E' },
  'Meta AI': { label: 'Meta AI' },
  Firefly: { label: 'Firefly' },
  Midjourney: { label: 'Midjourney' },
  'Stable Diffusion': { label: 'SD' },
  'Leonardo AI': { label: 'Leonardo' },
};

export function ToolBadge({ tool, color }: { tool: string; color: string }) {
  // "Other" lets people type anything, so an unknown name is expected.
  const { label, emoji } = PRESENTATION[tool] ?? { label: tool };

  return (
    <View style={styles.badge} accessibilityLabel={tool}>
      {emoji ? (
        <Text style={styles.emoji} maxFontSizeMultiplier={MaxFontScale.tight}>{emoji}</Text>
      ) : (
        <Ionicons name="sparkles-outline" size={13} color={color} />
      )}
      <Text style={[styles.label, { color }]} numberOfLines={1} maxFontSizeMultiplier={MaxFontScale.tight}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    maxWidth: '60%',
  },
  emoji: {
    fontSize: 12,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    flexShrink: 1,
  },
});
