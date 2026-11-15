import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A round back button that floats over an image or banner, with its own dark
 * backing so it reads on any picture. Opened from a shared link there is
 * nothing to go back to, so it goes to the feed instead.
 *
 * `solid` is for when the picture has scrolled away and a plain bar sits
 * behind it: no dark backing, and the icon in the text colour.
 */
export function FloatingBack({ solid = false }: { solid?: boolean }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
      style={[styles.button, { top: insets.top + Spacing.sm }, solid && styles.solid]}
      accessibilityRole="button"
      accessibilityLabel="Back">
      <Ionicons name="chevron-back" size={22} color={solid ? colors.foreground : '#fff'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    left: Spacing.base,
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: {
    backgroundColor: 'transparent',
  },
});
