import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Message } from '@/components/message';
import { Screen } from '@/components/screen';
import { FontSize, Fonts, MaxFontScale, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useCreator, useFollowPerson } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import { FOLLOWS_PAGE_SIZE, getFollowsPage, type FollowList, type FollowPerson } from '@/services/follows';

const AVATAR = 44;
/** Instagram's verified blue, the same as everywhere else in the app. */
const VERIFIED_BLUE = '#0095F6';

const TABS: { list: FollowList; label: string }[] = [
  { list: 'followers', label: 'Followers' },
  { list: 'following', label: 'Following' },
];

/**
 * A profile's Followers and Following, reached by tapping either count.
 * Public like the counts. Each row opens that person's profile, with Follow
 * or Following beside it, except on your own row.
 */
export default function FollowsScreen() {
  const colors = useTheme();
  const { id, list: initial } = useLocalSearchParams<{ id: string; list?: FollowList }>();
  const [list, setList] = useState<FollowList>(initial === 'following' ? 'following' : 'followers');
  const { creator } = useCreator(id);

  const counts: Record<FollowList, number | undefined> = {
    followers: creator?.followerCount,
    following: creator?.followingCount,
  };

  return (
    <Screen bottom>
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1} accessibilityRole="header">
          {creator?.displayName ?? ''}
        </Text>
      </View>

      <View style={[styles.switcher, { backgroundColor: colors.secondary }]}>
        {TABS.map((tab) => {
          const active = tab.list === list;
          const count = counts[tab.list];
          return (
            <Pressable
              key={tab.list}
              onPress={() => setList(tab.list)}
              hitSlop={{ top: 4, bottom: 4 }}
              style={[styles.segment, active && { backgroundColor: colors.background }]}
              accessibilityRole="tab"
              accessibilityLabel={count === undefined ? tab.label : `${tab.label}, ${count}`}
              accessibilityState={{ selected: active }}>
              <Text
                maxFontSizeMultiplier={MaxFontScale.control}
                style={[styles.segmentLabel, { color: active ? colors.foreground : colors.mutedForeground }]}>
                {tab.label}
                {count !== undefined && (
                  <Text style={{ color: colors.mutedForeground }}>{`  ${count.toLocaleString()}`}</Text>
                )}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Keyed, so each list keeps its own scroll and loads on its own. */}
      <People key={list} userId={id} list={list} />
    </Screen>
  );
}

function People({ userId, list }: { userId: string; list: FollowList }) {
  const colors = useTheme();
  const { user } = useAuth();
  const isOwn = user?.id === userId;
  const queryKey = ['follows', list, userId, user?.id];

  const people = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => getFollowsPage(userId, list, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < FOLLOWS_PAGE_SIZE ? undefined : allPages.length,
  });

  return (
    <FlatList
      data={people.data?.pages.flat() ?? []}
      keyExtractor={(person) => person.id}
      renderItem={({ item }) => <Person person={item} listKey={queryKey} isViewer={item.id === user?.id} />}
      contentContainerStyle={styles.list}
      refreshing={people.isRefetching}
      onRefresh={people.refetch}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (people.hasNextPage && !people.isFetchingNextPage) people.fetchNextPage();
      }}
      ListFooterComponent={
        people.isFetchingNextPage ? <ActivityIndicator style={styles.more} color={colors.mutedForeground} /> : null
      }
      ListEmptyComponent={
        people.isPending ? (
          <ActivityIndicator style={styles.loading} color={colors.mutedForeground} />
        ) : people.error ? (
          <Message
            title="Could not load this list"
            body="Check your connection and try again."
            action={{ label: 'Try again', onPress: () => people.refetch() }}
          />
        ) : list === 'followers' ? (
          <Message
            icon="people-outline"
            title="No followers yet"
            body={isOwn ? 'When people follow you, they show up here.' : 'Nobody follows this account yet.'}
          />
        ) : (
          <Message
            icon="person-add-outline"
            title="Not following anyone"
            body={
              isOwn
                ? 'Follow creators to see their new prompts in your Following feed.'
                : 'This account does not follow anyone yet.'
            }
            action={isOwn ? { label: 'Explore prompts', onPress: () => router.navigate('/search') } : undefined}
          />
        )
      }
    />
  );
}

function Person({
  person,
  listKey,
  isViewer,
}: {
  person: FollowPerson;
  listKey: readonly unknown[];
  isViewer: boolean;
}) {
  const colors = useTheme();
  const toggleFollow = useFollowPerson(person, listKey);
  const following = person.followedByViewer;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push({ pathname: '/profile/[id]', params: { id: person.id } })}
        style={styles.person}
        accessibilityRole="button"
        accessibilityLabel={`${person.displayName}${person.verified ? ', verified' : ''}, open profile`}>
        {person.avatarUrl ? (
          <Image source={{ uri: person.avatarUrl }} style={[styles.avatar, { backgroundColor: colors.secondary }]} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.muted }]}>
            <Text style={[styles.initial, { color: colors.secondaryForeground }]}>
              {person.displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.names}>
          <View style={styles.nameRow}>
            <Text
              style={[styles.name, { color: colors.foreground }]}
              numberOfLines={1}
              maxFontSizeMultiplier={MaxFontScale.tight}>
              {person.displayName}
            </Text>
            {person.verified && <Ionicons name="checkmark-circle" size={14} color={VERIFIED_BLUE} />}
          </View>
          {person.username && (
            <Text
              style={[styles.small, { color: colors.mutedForeground }]}
              numberOfLines={1}
              maxFontSizeMultiplier={MaxFontScale.tight}>
              @{person.username}
            </Text>
          )}
        </View>
      </Pressable>

      {isViewer ? (
        <Text style={[styles.small, { color: colors.mutedForeground }]}>You</Text>
      ) : (
        // Follow is the gold primary, Following the quiet outline: the same
        // pair as on a profile.
        <Pressable
          onPress={toggleFollow}
          hitSlop={6}
          style={({ pressed }) => [
            styles.follow,
            following
              ? { borderColor: colors.input, borderWidth: 1 }
              : { backgroundColor: colors.primary, borderColor: colors.primary, borderWidth: 1 },
            { opacity: pressed ? 0.7 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={following ? `Unfollow ${person.displayName}` : `Follow ${person.displayName}`}
          accessibilityState={{ selected: following }}>
          <Text
            maxFontSizeMultiplier={MaxFontScale.control}
            style={[styles.followLabel, { color: following ? colors.foreground : colors.primaryForeground }]}>
            {following ? 'Following' : 'Follow'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  back: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
  },
  switcher: {
    flexDirection: 'row',
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.sm,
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
  list: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxl,
    flexGrow: 1,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  more: {
    marginVertical: Spacing.base,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 68,
  },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: Radius.pill,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.md,
  },
  names: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.base,
    flexShrink: 1,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  follow: {
    paddingHorizontal: Spacing.base,
    minHeight: 34,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  followLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: FontSize.sm,
  },
});
