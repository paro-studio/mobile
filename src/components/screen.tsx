import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A screen's background and safe area. `bottom` keeps the content clear of
 * the phone's own navigation bar, for screens outside the tabs: the tab bar
 * does that for the screens inside it.
 */
export function Screen({ children, bottom = false }: { children: ReactNode; bottom?: boolean }) {
  const colors = useTheme();

  return (
    <SafeAreaView
      edges={bottom ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      {children}
    </SafeAreaView>
  );
}

export function ScreenTitle({ children }: { children: ReactNode }) {
  const colors = useTheme();

  return <Text style={[styles.title, { color: colors.foreground }]}>{children}</Text>;
}

/** Development stub. Nothing like this ships: the app has no "coming soon". */
export function NotBuiltYet({ screen }: { screen: string }) {
  const colors = useTheme();

  return (
    <Screen>
      <View style={styles.centre}>
        <ScreenTitle>{screen}</ScreenTitle>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          Not built yet.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xxl,
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
  },
});
