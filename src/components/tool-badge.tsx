import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Fonts, FontSize, MaxFontScale } from '@/constants/theme';

/**
 * How each AI tool is shown on a card, following web's AiToolBadge.
 *
 * Keys are the exact strings stored in `prompts.ai_tool`. A key that stops
 * matching falls through to the neutral treatment, it does not break.
 *
 * The OpenAI, Meta and Adobe marks are web's (Simple Icons, CC0), drawn white
 * on transparent and tinted to the text colour, as PNGs rather than SVG so no
 * native library is needed. Every other tool gets the sparkle and leans on
 * its label, which is why the label is never dropped.
 *
 * Only the label changes here, never the stored value. "DALL-E 3 (ChatGPT)"
 * is the ChatGPT option, and people know the app by that name, so it shows as
 * ChatGPT.
 */
const PRESENTATION: Record<string, { label: string; emoji?: string; mark?: ImageSource }> = {
  'NANO BANANA (Gemini)': { label: 'Nano Banana', emoji: '🍌' },
  'DALL-E 3 (ChatGPT)': { label: 'ChatGPT', mark: require('@/assets/images/tools/openai.png') },
  'Meta AI': { label: 'Meta AI', mark: require('@/assets/images/tools/meta.png') },
  Firefly: { label: 'Firefly', mark: require('@/assets/images/tools/adobe.png') },
  Midjourney: { label: 'Midjourney' },
  'Stable Diffusion': { label: 'SD' },
  'Leonardo AI': { label: 'Leonardo' },
};

/**
 * `full` lets the label take all the room it is given. By default it stops at
 * 60%, which on a card leaves room for the creator's name beside it. `label`
 * replaces the short name, as the post form's tool picker does.
 */
export function ToolBadge({
  tool,
  color,
  full = false,
  label: labelOverride,
}: {
  tool: string;
  color: string;
  full?: boolean;
  label?: string;
}) {
  // "Other" lets people type anything, so an unknown name is expected.
  const presentation = PRESENTATION[tool] ?? { label: tool };
  const { emoji, mark } = presentation;
  const label = labelOverride ?? presentation.label;

  return (
    <View style={[styles.badge, full && styles.full]} accessibilityLabel={tool}>
      {emoji ? (
        <Text style={styles.emoji} maxFontSizeMultiplier={MaxFontScale.tight}>{emoji}</Text>
      ) : mark ? (
        <Image source={mark} style={styles.mark} tintColor={color} contentFit="contain" />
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
  full: {
    maxWidth: '100%',
  },
  emoji: {
    fontSize: 12,
  },
  mark: {
    width: 13,
    height: 13,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    flexShrink: 1,
  },
});
