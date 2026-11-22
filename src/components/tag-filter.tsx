import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Fonts, FontSize, MaxFontScale, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A row of tag chips that scrolls sideways, styled like web's TagFilter: square
 * cornered chips, and a selected chip swaps to the foreground color.
 *
 * Web hides this row on phones and shows a "PARO Originals, coming soon" banner
 * in its place. The app has no coming soon, and on a phone the tags are the
 * quickest way to narrow the feed, so here they stay.
 */
export function TagFilter({
  tags,
  selected,
  onToggle,
  onClear,
  leading,
}: {
  tags: readonly string[];
  selected: readonly string[];
  onToggle: (tag: string) => void;
  onClear: () => void;
  /** Another filter shown first, in the same row, like Search's tool. */
  leading?: ReactNode;
}) {
  const colors = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {leading}
      {selected.length > 0 && (
        <Pressable
          onPress={onClear}
          hitSlop={{ top: 8, bottom: 8 }}
          style={styles.chip}
          accessibilityRole="button">
          <Text style={[styles.label, { color: colors.mutedForeground }]} maxFontSizeMultiplier={MaxFontScale.control}>Clear all</Text>
        </Pressable>
      )}

      {tags.map((tag) => {
        const isSelected = selected.includes(tag);
        return (
          <Pressable
            key={tag}
            onPress={() => onToggle(tag)}
            hitSlop={{ top: 8, bottom: 8 }}
            style={[
              styles.chip,
              { backgroundColor: isSelected ? colors.foreground : colors.secondary },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}>
            <Text
              maxFontSizeMultiplier={MaxFontScale.control}
              style={[
                styles.label,
                { color: isSelected ? colors.background : colors.secondaryForeground },
              ]}>
              {tag}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 6,
    paddingHorizontal: Spacing.base,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
});
