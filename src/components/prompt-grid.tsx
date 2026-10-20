import { FlashList, type FlashListRef } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { router, useScrollToTop } from 'expo-router';
import { useRef, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PromptCard } from '@/components/prompt-card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedPrompt } from '@/services/prompts';

/** Screen edge to card, and half the gap between the two columns. Web: 16 and 10. */
export const GUTTER = Spacing.base;
const HALF_GAP = 5;

/**
 * The two column masonry of prompt cards, used by the feed, profiles and the
 * Library. Tapping a card opens its prompt page.
 *
 * Masonry places each card in whichever column is shorter, so a card's index
 * says nothing about its column. Every card gets the same padding on both sides
 * and the list makes up the rest of the outer margin, which is right whichever
 * column a card lands in. The header is pulled back out to full width.
 */
export function PromptGrid({
  prompts,
  header,
  empty,
  onEndReached,
  loadingMore,
  refreshing,
  onRefresh,
}: {
  prompts: FeedPrompt[];
  header?: ReactElement;
  empty?: ReactElement;
  onEndReached?: () => void;
  loadingMore?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const colors = useTheme();

  // Tapping the tab you are already on scrolls back to the top. Does nothing
  // on screens outside the tab bar, like other people's profiles.
  const listRef = useRef<FlashListRef<FeedPrompt>>(null);
  useScrollToTop(listRef);

  return (
    <FlashList
      ref={listRef}
      data={prompts}
      masonry
      numColumns={2}
      // No optimizeItemArrangement: it rebalances columns whenever a card's
      // height changes, so cards jumped between columns while scrolling.
      keyExtractor={(item) => item.id}
      // With the search keyboard open, the first tap on a card opens it,
      // instead of only closing the keyboard.
      keyboardShouldPersistTaps="handled"
      onRefresh={
        onRefresh &&
        (() => {
          // A light tap to confirm the pull registered.
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onRefresh();
        })
      }
      refreshing={refreshing ?? false}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.8}
      contentContainerStyle={styles.list}
      ListHeaderComponent={header ? <View style={styles.fullWidth}>{header}</View> : null}
      ListEmptyComponent={empty ? <View style={styles.fullWidth}>{empty}</View> : null}
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.mutedForeground} />
          </View>
        ) : null
      }
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <PromptCard
            prompt={item}
            onPress={() => router.push({ pathname: '/prompt/[id]', params: { id: item.id } })}
          />
        </View>
      )}
    />
  );
}

/** Placeholder cards while the first page loads, as web does, instead of a spinner. */
export function GridSkeleton() {
  const colors = useTheme();
  const columns = [
    [1.33, 0.8, 1.1],
    [0.9, 1.25, 0.75],
  ];

  return (
    <View style={styles.skeleton}>
      {columns.map((ratios, column) => (
        <View key={column} style={styles.skeletonColumn}>
          {ratios.map((ratio, i) => (
            <View key={i} style={styles.skeletonCard}>
              <View
                style={[styles.skeletonImage, { aspectRatio: 1 / ratio, backgroundColor: colors.secondary }]}
              />
              <View style={[styles.skeletonLine, { width: '75%', backgroundColor: colors.secondary }]} />
              <View style={[styles.skeletonLine, { width: '50%', backgroundColor: colors.secondary }]} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: GUTTER - HALF_GAP,
  },
  fullWidth: {
    marginHorizontal: -(GUTTER - HALF_GAP),
  },
  cell: {
    paddingHorizontal: HALF_GAP,
  },
  footer: {
    paddingVertical: Spacing.base,
  },
  skeleton: {
    flexDirection: 'row',
    paddingHorizontal: GUTTER,
    gap: HALF_GAP * 2,
  },
  skeletonColumn: {
    flex: 1,
  },
  skeletonCard: {
    marginBottom: Spacing.base,
    gap: 6,
  },
  skeletonImage: {
    width: '100%',
    borderRadius: Radius.card,
    marginBottom: 2,
  },
  skeletonLine: {
    height: 10,
    borderRadius: Radius.sm,
  },
});
