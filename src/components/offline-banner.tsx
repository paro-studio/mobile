import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, FontSize, MaxFontScale, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useIsOffline } from '@/lib/network';

/**
 * A small pill under the status bar while the phone is offline. It floats
 * over the screen without taking space or catching taps, so saved and already
 * loaded prompts stay readable and usable underneath. Inverted colors, so it
 * stands out on any screen in either theme.
 */
export function OfflineBanner() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const offline = useIsOffline();

  if (!offline) return null;

  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + Spacing.xs }]}>
      <View
        style={[styles.pill, { backgroundColor: colors.foreground }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite">
        <Ionicons name="cloud-offline-outline" size={14} color={colors.background} />
        <Text style={[styles.text, { color: colors.background }]} maxFontSizeMultiplier={MaxFontScale.tight}>
          You’re offline. Showing what’s saved.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  text: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
