import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, FontSize, MaxFontScale, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Empty and error states, after web's: the gold sparkle, a serif line, a short
 * explanation and at most one action. `children` replaces the action when a
 * screen needs something else there, like the sign in button.
 */
export function Message({
  title,
  body,
  action,
  icon = 'sparkles',
  children,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  icon?: keyof typeof Ionicons.glyphMap;
  children?: ReactNode;
}) {
  const colors = useTheme();

  return (
    <View style={styles.message}>
      <Ionicons name={icon} size={24} color={colors.goldInk} />
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>{body}</Text>
      {action && (
        <Pressable
          onPress={action.onPress}
          // The button is 36 high; this brings the touch area up to 48.
          hitSlop={6}
          style={[styles.outlineButton, { borderColor: colors.input }]}
          accessibilityRole="button">
          <Text style={[styles.buttonLabel, { color: colors.foreground }]} maxFontSizeMultiplier={MaxFontScale.control}>{action.label}</Text>
        </Pressable>
      )}
      {children && <View style={styles.children}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    lineHeight: 19,
    textAlign: 'center',
  },
  outlineButton: {
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.base,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.sm,
  },
  buttonLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
  children: {
    alignSelf: 'stretch',
    marginTop: Spacing.sm,
  },
});
