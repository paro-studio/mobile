import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GoogleSignInButton } from '@/components/google-sign-in';
import { Message } from '@/components/message';
import { GridSkeleton, GUTTER, PromptGrid } from '@/components/prompt-grid';
import { Screen, ScreenTitle } from '@/components/screen';
import { FontSize, Fonts, Radius, Spacing, MaxFontScale } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { FEED_PAGE_SIZE, getLibraryCount, getLibraryPage, type LibraryKind } from '@/services/prompts';

const TABS: { kind: LibraryKind; label: string }[] = [
  { kind: 'saved', label: 'Saved' },
  { kind: 'liked', label: 'Liked' },
];

/**
 * The Library: prompts you saved, and prompts you liked. Web has these as two
 * separate pages off the account menu; here they are one tab with a switch.
 *
 * Signed out it explains itself and offers sign in, rather than disappearing,
 * so the tab bar keeps the same shape either way.
 */
export default function LibraryScreen() {
  const { user } = useAuth();
  const [kind, setKind] = useState<LibraryKind>('saved');

  return (
    <Screen>
      <View style={styles.header}>
        <ScreenTitle>Library</ScreenTitle>
      </View>
      {user ? (
        <LibraryGrid userId={user.id} kind={kind} onKindChange={setKind} />
      ) : (
        <Message
          icon="bookmark-outline"
          title="Your saved prompts live here"
          body="Sign in to save prompts you want to come back to, and find the ones you liked.">
          <GoogleSignInButton />
        </Message>
      )}
    </Screen>
  );
}

function LibraryGrid({
  userId,
  kind,
  onKindChange,
}: {
  userId: string;
  kind: LibraryKind;
  onKindChange: (kind: LibraryKind) => void;
}) {
  const { data, isPending, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['library', kind, userId],
      queryFn: ({ pageParam }) => getLibraryPage(kind, userId, pageParam),
      initialPageParam: 0,
      getNextPageParam: (lastPage, allPages) =>
        lastPage.length < FEED_PAGE_SIZE ? undefined : allPages.length,
    });

  // Under the same keys as the lists, so saving or liking anywhere refreshes
  // the count along with the list.
  const saved = useQuery({
    queryKey: ['library', 'saved', 'count', userId],
    queryFn: () => getLibraryCount('saved', userId),
  });
  const liked = useQuery({
    queryKey: ['library', 'liked', 'count', userId],
    queryFn: () => getLibraryCount('liked', userId),
  });

  return (
    <PromptGrid
      prompts={data?.pages.flat() ?? []}
      refreshing={isRefetching}
      onRefresh={refetch}
      loadingMore={isFetchingNextPage}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) fetchNextPage();
      }}
      header={
        <Switcher value={kind} onChange={onKindChange} counts={{ saved: saved.data, liked: liked.data }} />
      }
      empty={
        isPending ? (
          <GridSkeleton />
        ) : error ? (
          <Message
            title="Could not load your library"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => refetch() }}
          />
        ) : kind === 'saved' ? (
          <Message
            icon="bookmark-outline"
            title="Nothing saved yet"
            body="Tap the bookmark on any prompt to keep it here."
            action={{ label: 'Explore prompts', onPress: () => router.navigate('/search') }}
          />
        ) : (
          <Message
            icon="heart-outline"
            title="Nothing liked yet"
            body="Prompts you like show up here."
            action={{ label: 'Explore prompts', onPress: () => router.navigate('/search') }}
          />
        )
      }
    />
  );
}

/** Two segments, styled like the feed's sort options, each with its count once above 0. */
function Switcher({
  value,
  onChange,
  counts,
}: {
  value: LibraryKind;
  onChange: (kind: LibraryKind) => void;
  counts: Record<LibraryKind, number | undefined>;
}) {
  const colors = useTheme();

  return (
    <View style={[styles.switcher, { backgroundColor: colors.secondary }]}>
      {TABS.map(({ kind, label }) => {
        const active = kind === value;
        const count = counts[kind];
        return (
          <Pressable
            key={kind}
            onPress={() => onChange(kind)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.segment, active && { backgroundColor: colors.background }]}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label}, ${count}` : label}
            accessibilityState={{ selected: active }}>
            <Text
              maxFontSizeMultiplier={MaxFontScale.control}
              style={[
                styles.segmentLabel,
                { color: active ? colors.foreground : colors.mutedForeground },
              ]}>
              {label}
              {!!count && (
                <Text style={{ color: colors.mutedForeground }}>{`  ${count.toLocaleString()}`}</Text>
              )}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: GUTTER,
    paddingVertical: Spacing.md,
  },
  switcher: {
    flexDirection: 'row',
    marginHorizontal: GUTTER,
    marginBottom: Spacing.base,
    padding: 3,
    borderRadius: Radius.base,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  segmentLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
