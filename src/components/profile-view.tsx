import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/message';
import { GridSkeleton, GUTTER, PromptGrid } from '@/components/prompt-grid';
import { FontSize, Fonts, Radius, Spacing } from '@/constants/theme';
import { useBlock } from '@/hooks/use-blocks';
import { useCreator } from '@/hooks/use-social';
import { useTheme } from '@/hooks/use-theme';
import { canPost } from '@/lib/creators';
import { shareProfile } from '@/lib/share';
import { FEED_PAGE_SIZE, getCreatorPromptsPage } from '@/services/prompts';
import type { Creator } from '@/services/profiles';

const AVATAR = 84;

/**
 * A profile: banner, avatar, name, bio, counts, follow, then their prompts in
 * the same grid as the feed. Public, like web. Used for creator pages and for
 * the user's own profile on the You tab.
 *
 * `ownAction` is what sits where Follow would on your own profile, since you
 * cannot follow yourself (the database refuses it).
 */
export function ProfileView({ userId, ownAction }: { userId: string; ownAction?: ReactNode }) {
  const { creator, isPending, refetch, isOwn, toggleFollow } = useCreator(userId);
  const { blocked, setBlocked, busy } = useBlock(userId);

  const prompts = useInfiniteQuery({
    queryKey: ['creator-prompts', userId],
    queryFn: ({ pageParam }) => getCreatorPromptsPage(userId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < FEED_PAGE_SIZE ? undefined : allPages.length,
  });

  if (creator === null) {
    return <Message title="Profile not found" body="This account may have been deleted." />;
  }

  if (!creator) {
    return isPending ? (
      <GridSkeleton />
    ) : (
      <Message
        title="Could not load this profile"
        body="Check your connection and try again."
        action={{ label: 'Try again', onPress: () => refetch() }}
      />
    );
  }

  // Someone you blocked: the profile still opens, so you can undo it, but
  // their prompts stay hidden like everywhere else.
  if (blocked) {
    return (
      <PromptGrid
        prompts={[]}
        header={
          <ProfileHeader
            creator={creator}
            action={
              <Button label="Unblock" variant="outline" loading={busy} onPress={() => setBlocked(false)} />
            }
          />
        }
        empty={
          <Message
            icon="ban-outline"
            title="You blocked this account"
            body="Their prompts are hidden from your feed and search. Unblock to see them again."
          />
        }
      />
    );
  }

  return (
    <PromptGrid
      prompts={prompts.data?.pages.flat() ?? []}
      refreshing={prompts.isRefetching}
      onRefresh={() => {
        refetch();
        prompts.refetch();
      }}
      loadingMore={prompts.isFetchingNextPage}
      onEndReached={() => {
        if (prompts.hasNextPage && !prompts.isFetchingNextPage) prompts.fetchNextPage();
      }}
      header={
        <ProfileHeader
          creator={creator}
          action={
            isOwn ? (
              ownAction
            ) : (
              <Button
                label={creator.followedByViewer ? 'Following' : 'Follow'}
                variant={creator.followedByViewer ? 'outline' : 'primary'}
                onPress={toggleFollow}
              />
            )
          }
        />
      }
      empty={
        prompts.isPending ? (
          <GridSkeleton />
        ) : prompts.error ? (
          <Message
            title="Could not load the prompts"
            body="Check your connection and pull down to try again."
            action={{ label: 'Try again', onPress: () => prompts.refetch() }}
          />
        ) : isOwn && !canPost(creator) ? (
          // Your own profile, not a creator: the way to become one, rather
          // than an empty grid you cannot fill.
          <Message
            icon="sparkles-outline"
            title="Become a Paro creator"
            body="Creators post their prompts here for everyone to recreate. Apply from the Create tab."
            action={{ label: 'Become a creator', onPress: () => router.navigate('/create') }}
          />
        ) : (
          <Message
            icon="images-outline"
            title="No prompts yet"
            body={isOwn ? 'Prompts you post show up here.' : 'Nothing posted so far.'}
          />
        )
      }
    />
  );
}

function ProfileHeader({ creator, action }: { creator: Creator; action?: ReactNode }) {
  const colors = useTheme();

  return (
    <View>
      {creator.coverUrl ? (
        <Image source={{ uri: creator.coverUrl }} style={styles.cover} contentFit="cover" />
      ) : (
        <View style={[styles.cover, { backgroundColor: colors.secondary }]} />
      )}

      <View style={styles.body}>
        {creator.avatarUrl ? (
          <Image
            source={{ uri: creator.avatarUrl }}
            style={[styles.avatar, { borderColor: colors.background }]}
          />
        ) : (
          <View
            style={[
              styles.avatar,
              styles.avatarFallback,
              { borderColor: colors.background, backgroundColor: colors.muted },
            ]}>
            <Text style={[styles.initial, { color: colors.secondaryForeground }]}>
              {creator.displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.foreground }]}>{creator.displayName}</Text>
          {creator.verified && <Ionicons name="checkmark-circle" size={18} color="#0095F6" />}
        </View>
        {creator.username && (
          <Text style={[styles.small, { color: colors.mutedForeground }]}>@{creator.username}</Text>
        )}

        {creator.bio && <Text style={[styles.bio, { color: colors.foreground }]}>{creator.bio}</Text>}

        <View style={styles.stats}>
          {/* Most accounts never post, so "0 prompts" is only shown to
              people who can. */}
          {(creator.promptCount > 0 || canPost(creator)) && (
            <Count value={creator.promptCount} label={creator.promptCount === 1 ? 'prompt' : 'prompts'} />
          )}
          <Count
            value={creator.followerCount}
            label={creator.followerCount === 1 ? 'follower' : 'followers'}
            onPress={() => router.push({ pathname: '/follows/[id]', params: { id: creator.id, list: 'followers' } })}
          />
          <Count
            value={creator.followingCount}
            label="following"
            onPress={() => router.push({ pathname: '/follows/[id]', params: { id: creator.id, list: 'following' } })}
          />
        </View>

        {/* The main action (Follow, or Edit on your own), then Share, in the
            same shape as the prompt page's bottom bar. */}
        <View style={styles.actions}>
          {action && <View style={styles.flex}>{action}</View>}
          <IconButton
            icon="share-outline"
            label={`Share ${creator.displayName}'s profile`}
            onPress={() =>
              shareProfile({ id: creator.id, name: creator.displayName }).catch(() => {})
            }
          />
        </View>
      </View>

      {(creator.promptCount > 0 || canPost(creator)) && (
        <Text style={[styles.section, { color: colors.foreground }]}>Prompts</Text>
      )}
    </View>
  );
}

/** A count under the name. Followers and following open their lists. */
function Count({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const colors = useTheme();

  const text = (
    <Text style={[styles.small, { color: colors.mutedForeground }]}>
      <Text style={[styles.countValue, { color: colors.foreground }]}>{value.toLocaleString()}</Text>{' '}
      {label}
    </Text>
  );
  if (!onPress) return text;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      accessibilityRole="button"
      accessibilityLabel={`${value.toLocaleString()} ${label}, show list`}>
      {text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cover: {
    width: '100%',
    height: 128,
  },
  body: {
    paddingHorizontal: GUTTER,
    gap: Spacing.xs,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: Radius.pill,
    borderWidth: 3,
    marginTop: -AVATAR / 2,
    marginBottom: Spacing.sm,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xxl,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.xl,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  small: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.sm,
  },
  bio: {
    fontFamily: Fonts.sans,
    fontSize: FontSize.base,
    lineHeight: 21,
    marginTop: Spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.base,
    marginTop: Spacing.sm,
  },
  countValue: {
    fontFamily: Fonts.sansSemibold,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.base,
  },
  flex: {
    flex: 1,
  },
  section: {
    fontFamily: Fonts.serif,
    fontSize: FontSize.lg,
    paddingHorizontal: GUTTER,
    marginTop: Spacing.xl,
    marginBottom: Spacing.base,
  },
});
