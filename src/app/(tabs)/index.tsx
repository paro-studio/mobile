import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Message } from '@/components/message';
import { GridSkeleton, GUTTER, PromptGrid } from '@/components/prompt-grid';
import { Screen } from '@/components/screen';
import { TagFilter } from '@/components/tag-filter';
import { STANDARD_TAGS } from '@/constants/tags';
import { FontSize, Fonts, Radius, Spacing, TouchTarget, MaxFontScale } from '@/constants/theme';
import { useActivityDot } from '@/hooks/use-activity';
import { useAuth } from '@/hooks/use-auth';
import { useTheme, useThemeName } from '@/hooks/use-theme';
import { FEED_PAGE_SIZE, getFeedPage, type FeedSort } from '@/services/prompts';

const SORT_LABELS: Record<FeedSort, { tab: string; heading: string }> = {
  newest: { tab: 'Newest', heading: 'Latest Prompts' },
  most_copied: { tab: 'Most copied', heading: 'Most Copied' },
  following: { tab: 'Following', heading: 'Following' },
};

/**
 * The feed. Public, no account needed, which is the single most important
 * difference from the website.
 *
 * Laid out after parostudios.in on a phone: the logo bar, then a serif heading
 * over a two column masonry with a 10pt gutter. Two column masonry with natural
 * aspect ratios is the product's visual signature and works better on a phone
 * than on desktop. CSS columns do not exist here, so this is FlashList in
 * masonry mode, which also recycles views, and that matters for a long image
 * feed.
 *
 * The tags and heading scroll with the list rather than sitting fixed, so the
 * images get the whole screen once you start scrolling.
 */
export default function FeedScreen() {
  const colors = useTheme();
  const { user } = useAuth();
  const [chosenSort, setSort] = useState<FeedSort>('newest');
  const [tags, setTags] = useState<string[]>([]);

  // Following only exists signed in. Signing out while on it falls back.
  const sort = chosenSort === 'following' && !user ? 'newest' : chosenSort;
  const sorts = (Object.keys(SORT_LABELS) as FeedSort[]).filter(
    (option) => option !== 'following' || !!user
  );

  // A tag tapped on a prompt page arrives as ?tag=, and shows that tag alone.
  // The param is cleared once applied, so tapping the same tag again works.
  const { tag: tagParam } = useLocalSearchParams<{ tag?: string }>();
  useEffect(() => {
    if (!tagParam) return;
    // Applying a value from the address is what this effect is for, and the
    // param has to be cleared here too, which cannot happen during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTags([tagParam]);
    router.setParams({ tag: undefined });
  }, [tagParam]);

  const { data, isPending, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch, isRefetching } =
    useInfiniteQuery({
      queryKey: ['prompts', 'feed', sort, tags, user?.id],
      queryFn: ({ pageParam }) => getFeedPage(pageParam, { sort, tags, viewerId: user?.id }),
      initialPageParam: 0,
      getNextPageParam: (lastPage, allPages) =>
        lastPage.length < FEED_PAGE_SIZE ? undefined : allPages.length,
    });

  const toggleTag = (tag: string) =>
    setTags((current) =>
      current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag].sort()
    );

  return (
    <Screen>
      <Header />
      <PromptGrid
        prompts={data?.pages.flat() ?? []}
        refreshing={isRefetching}
        onRefresh={refetch}
        loadingMore={isFetchingNextPage}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        header={
          <View style={styles.listHeader}>
            <TagFilter
              // A tag from a prompt page can be one of the creator's own, which
              // is not in the standard list: shown first, so the filter that
              // is on can be seen and turned off.
              tags={[...tags.filter((tag) => !(STANDARD_TAGS as readonly string[]).includes(tag)), ...STANDARD_TAGS]}
              selected={tags}
              onToggle={toggleTag}
              onClear={() => setTags([])}
            />
            <View style={styles.sectionRow}>
              <Text style={[styles.heading, { color: colors.foreground }]}>
                {SORT_LABELS[sort].heading}
              </Text>
              <SortPicker options={sorts} value={sort} onChange={setSort} />
            </View>
          </View>
        }
        empty={
          isPending ? (
            <GridSkeleton />
          ) : error ? (
            <Message
              title="Could not load the feed"
              body="Check your connection and pull down to try again."
            />
          ) : tags.length > 0 ? (
            <Message
              title="No prompts found"
              body="Try other tags, or clear them to see everything."
              action={{ label: 'Clear filters', onPress: () => setTags([]) }}
            />
          ) : sort === 'following' ? (
            <Message
              icon="people-outline"
              title="Nothing here yet"
              body="Follow creators from their profile, and their new prompts show up here."
              action={{ label: 'Find creators', onPress: () => router.navigate('/search') }}
            />
          ) : (
            <Message
              title="No prompts yet"
              body="Be the first to share your creative prompt and inspire the community."
            />
          )
        }
      />
    </Screen>
  );
}

/**
 * Logo and wordmark on the left, like web's mobile navbar. On the right,
 * search and the bell for Activity, with a gold dot when something is new.
 */
function Header() {
  const colors = useTheme();
  const themeName = useThemeName();
  const dot = useActivityDot();

  return (
    <View style={[styles.header, { borderBottomColor: colors.border }]}>
      <View style={styles.brand} accessibilityRole="header" accessibilityLabel="Paro">
        <Image
          source={require('@/assets/images/logo.webp')}
          style={styles.logo}
          contentFit="contain"
          // The logo's own gold is too pale to see on the light background.
          tintColor={themeName === 'light' ? colors.goldInk : undefined}
        />
        <Text style={[styles.wordmark, { color: colors.foreground }]} maxFontSizeMultiplier={MaxFontScale.tight}>PARO</Text>
      </View>

      <Pressable
        onPress={() => router.navigate('/search')}
        style={({ pressed }) => [
          styles.iconButton,
          { backgroundColor: pressed ? colors.secondary : 'transparent' },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Search">
        <Ionicons name="search-outline" size={20} color={colors.foreground} />
      </Pressable>

      <Pressable
        onPress={() => router.push('/activity')}
        style={({ pressed }) => [
          styles.iconButton,
          { backgroundColor: pressed ? colors.secondary : 'transparent' },
        ]}
        accessibilityRole="button"
        accessibilityLabel={dot ? 'Activity, new' : 'Activity'}>
        <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
        {dot && <View style={[styles.dot, { backgroundColor: colors.gold, borderColor: colors.background }]} />}
      </Pressable>
    </View>
  );
}

/** Web's desktop sort buttons: plain text, the active one on a secondary fill. */
function SortPicker({
  options,
  value,
  onChange,
}: {
  options: FeedSort[];
  value: FeedSort;
  onChange: (sort: FeedSort) => void;
}) {
  const colors = useTheme();

  return (
    <View style={styles.sortRow}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            hitSlop={{ top: 10, bottom: 10 }}
            style={[styles.sortOption, active && { backgroundColor: colors.secondary }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}>
            <Text
              maxFontSizeMultiplier={MaxFontScale.tight}
              style={[
                styles.sortLabel,
                { color: active ? colors.foreground : colors.mutedForeground },
              ]}>
              {SORT_LABELS[option].tab}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    // Pushes search and the bell together to the right.
    marginRight: 'auto',
  },
  logo: {
    width: 40,
    height: 40,
  },
  wordmark: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    letterSpacing: -0.3,
  },
  iconButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 11,
    right: 12,
    width: 9,
    height: 9,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  listHeader: {
    paddingTop: Spacing.base,
    gap: Spacing.base,
    paddingBottom: Spacing.base,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: GUTTER,
  },
  heading: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  sortRow: {
    flexDirection: 'row',
    gap: 2,
  },
  sortOption: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
  },
  sortLabel: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
});
