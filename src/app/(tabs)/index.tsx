import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { PromptCard } from '@/components/prompt-card';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { FEED_PAGE_SIZE, getFeedPage } from '@/services/prompts';

/**
 * The feed. Public, no account needed, which is the single most important
 * difference from the website.
 *
 * Two column masonry with natural aspect ratios is the product's visual
 * signature and works better on a phone than on desktop, so it stays. CSS
 * columns do not exist here, so this is FlashList in masonry mode, which also
 * recycles views, and that matters for a long image feed.
 *
 * Sort and tag filters are not wired up yet.
 */
export default function FeedScreen() {
  const colors = useTheme();

  const { data, isPending, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch, isRefetching } =
    useInfiniteQuery({
      queryKey: ['prompts', 'feed', 'newest'],
      queryFn: ({ pageParam }) => getFeedPage(pageParam),
      initialPageParam: 0,
      getNextPageParam: (lastPage, allPages) =>
        lastPage.length < FEED_PAGE_SIZE ? undefined : allPages.length,
    });

  const prompts = data?.pages.flat() ?? [];

  if (isPending) {
    return (
      <Screen>
        <Header />
        <View style={styles.centre}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <Header />
        <View style={styles.centre}>
          <Text style={[styles.body, { color: colors.foreground }]}>Could not load the feed.</Text>
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>{error.message}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Header />
      <FlashList
        data={prompts}
        masonry
        numColumns={2}
        optimizeItemArrangement
        keyExtractor={(item) => item.id}
        onRefresh={refetch}
        refreshing={isRefetching}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.8}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.body, { color: colors.mutedForeground }]}>No prompts yet.</Text>
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.mutedForeground} />
            </View>
          ) : null
        }
        renderItem={({ item, index }) => (
          <View style={index % 2 === 0 ? styles.columnLeft : styles.columnRight}>
            <PromptCard prompt={item} />
          </View>
        )}
      />
    </Screen>
  );
}

function Header() {
  return (
    <View style={styles.header}>
      <ScreenTitle>PARO</ScreenTitle>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  list: {
    paddingHorizontal: Spacing.md,
  },
  columnLeft: {
    paddingRight: Spacing.xs,
  },
  columnRight: {
    paddingLeft: Spacing.xs,
  },
  footer: {
    paddingVertical: Spacing.base,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    textAlign: 'center',
  },
  caption: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
});
