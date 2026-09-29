import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { Fonts, FontSize, MaxFontScale, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Web's two button styles: `primary` is filled (charcoal on light, gold on
 * dark), `outline` is the bordered one web uses for Continue with Google.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
}) {
  const colors = useTheme();
  const primary = variant === 'primary';
  const textColor = primary ? colors.primaryForeground : colors.foreground;
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: colors.primary }
          : { borderColor: colors.input, borderWidth: 1, backgroundColor: colors.background },
        { opacity: inactive ? 0.5 : pressed ? 0.85 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={16} color={textColor} />}
          <Text style={[styles.label, { color: textColor }]} maxFontSizeMultiplier={MaxFontScale.control}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.base,
    borderRadius: Radius.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
  },
});
