import { Pressable, StyleSheet, Text } from 'react-native';

import { FontSize, Fonts, MaxFontScale, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The small Follow button on a row: gold when you can follow, a quiet
 * outline once you do, the same pair as on a profile. `label` changes the
 * gold one's words, as in Activity's "Follow back".
 */
export function FollowButton({
  following,
  onPress,
  name,
  label = 'Follow',
}: {
  following: boolean;
  onPress: () => void;
  /** Who it is for, for screen readers. */
  name: string;
  label?: string;
}) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        following
          ? { borderColor: colors.input }
          : { backgroundColor: colors.primary, borderColor: colors.primary },
        { opacity: pressed ? 0.7 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={following ? `Unfollow ${name}` : `${label} ${name}`}
      accessibilityState={{ selected: following }}>
      <Text
        maxFontSizeMultiplier={MaxFontScale.control}
        style={[styles.label, { color: following ? colors.foreground : colors.primaryForeground }]}>
        {following ? 'Following' : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: Spacing.base,
    minHeight: 34,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
