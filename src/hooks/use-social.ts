import { useMutation, useQuery, useQueryClient, type InfiniteData, type QueryKey } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { dialog } from '@/components/dialog';
import { useAuth } from '@/hooks/use-auth';
import { patchCards } from '@/lib/card-cache';
import { offerNotifications } from '@/lib/notifications';
import type { FollowPerson } from '@/services/follows';
import { getCreator, type Creator } from '@/services/profiles';
import {
  getPromptSocial,
  setFollow,
  setLike,
  setRating,
  setSave,
  type PromptSocial,
} from '@/services/social';

type SignInReason = 'like' | 'save' | 'follow' | 'rate';

/**
 * How every social tap behaves:
 *
 * - Signed out, it opens the sign in sheet and changes nothing
 * - The screen changes at once (onMutate), before the request
 * - The request sends the state the user can see they asked for, never "flip"
 * - Taps on the same thing share a scope, so their requests run one at a time
 *   in the order tapped. Two quick taps cannot land in the wrong order
 * - When the last of those requests settles, the screen reloads what the
 *   server says. A failure therefore puts back the true state, without a
 *   snapshot rollback that could undo another tap that did succeed
 */
function useSocialMutation<TVars>({
  key,
  queryKey,
  reason,
  mutationFn,
  optimistic,
  alsoInvalidate = [],
  failure,
  haptic,
}: {
  key: QueryKey;
  queryKey: QueryKey;
  reason: SignInReason;
  mutationFn: (userId: string, vars: TVars) => Promise<void>;
  optimistic: (vars: TVars) => void;
  alsoInvalidate?: QueryKey[];
  failure: string;
  /** Like light, save medium, rating a selection tick. */
  haptic: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const mutation = useMutation({
    mutationKey: key,
    scope: { id: JSON.stringify(key) },
    mutationFn: (vars: TVars) => mutationFn(user!.id, vars),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey });
      optimistic(vars);
    },
    onError: () => dialog.alert('Something went wrong', failure),
    onSettled: () => {
      // 1 is this mutation itself. Anything more is still queued behind it.
      if (queryClient.isMutating({ mutationKey: key }) > 1) return;
      queryClient.invalidateQueries({ queryKey });
      for (const other of alsoInvalidate) queryClient.invalidateQueries({ queryKey: other });
    },
  });

  return (vars: TVars) => {
    if (!user) {
      router.push({ pathname: '/sign-in', params: { reason } });
      return;
    }
    haptic();
    mutation.mutate(vars);
  };
}

/** Likes, save state and rating for one prompt, with the actions to change them. */
export function usePromptSocial(promptId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = ['prompt-social', promptId, user?.id];

  const query = useQuery({
    queryKey,
    queryFn: () => getPromptSocial(promptId, user?.id),
  });

  const update = (change: (old: PromptSocial) => PromptSocial) =>
    queryClient.setQueryData<PromptSocial>(queryKey, (old) => old && change(old));

  // Keep the prompt's cards in the feed, profiles, Library and search showing
  // the same numbers: after a tap, after the server answers, and after a
  // failure puts the old numbers back.
  const counts = query.data;
  useEffect(() => {
    if (!counts) return;
    patchCards(queryClient, promptId, {
      likeCount: counts.likeCount,
      ratingCount: counts.ratingCount,
      ratingAverage: counts.ratingAverage,
      // Only known signed in; signed out, cards have no heart state to keep.
      ...(user ? { likedByViewer: counts.liked } : {}),
    });
  }, [queryClient, promptId, counts, user]);

  const setLiked = useSocialMutation({
    key: ['like', promptId],
    queryKey,
    reason: 'like',
    mutationFn: (userId, active: boolean) => setLike(userId, promptId, active),
    optimistic: (active) =>
      update((old) =>
        old.liked === active
          ? old
          : { ...old, liked: active, likeCount: Math.max(0, old.likeCount + (active ? 1 : -1)) }
      ),
    alsoInvalidate: [['library', 'liked']],
    failure: 'Your like could not be saved. Please try again.',
    haptic: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  });

  const setSaved = useSocialMutation({
    key: ['save', promptId],
    queryKey,
    reason: 'save',
    mutationFn: (userId, active: boolean) => setSave(userId, promptId, active),
    optimistic: (active) => update((old) => ({ ...old, saved: active })),
    alsoInvalidate: [['library', 'saved']],
    failure: 'The prompt could not be saved. Please try again.',
    haptic: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  });

  const rate = useSocialMutation({
    key: ['rate', promptId],
    queryKey,
    reason: 'rate',
    mutationFn: (userId, rating: number) => setRating(userId, promptId, rating),
    optimistic: (rating) =>
      update((old) => {
        const sum = (old.ratingAverage ?? 0) * old.ratingCount;
        const count = old.myRating === null ? old.ratingCount + 1 : old.ratingCount;
        const newSum = sum - (old.myRating ?? 0) + rating;
        return { ...old, myRating: rating, ratingCount: count, ratingAverage: newSum / count };
      }),
    failure: 'Your rating could not be saved. Please try again.',
    haptic: () => Haptics.selectionAsync(),
  });

  const data = query.data;

  // Before the current state has loaded, a tap cannot know which way to go.
  // Say so and try again, rather than ignore the tap.
  const notLoaded = () => {
    void query.refetch();
    dialog.alert('Not loaded yet', 'Check your connection and try again in a moment.');
  };

  return {
    social: data,
    // Signed out, the mutation opens the sign in sheet, whatever has loaded.
    toggleLike: () => (data ? setLiked(!data.liked) : user ? notLoaded() : setLiked(true)),
    toggleSave: () => (data ? setSaved(!data.saved) : user ? notLoaded() : setSaved(true)),
    rate,
  };
}

/** A creator's profile and counts, with follow. */
export function useCreator(userId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = ['creator', userId, user?.id];

  const query = useQuery({
    queryKey,
    queryFn: () => getCreator(userId, user?.id),
  });

  const setFollowing = useSocialMutation({
    key: ['follow', userId],
    queryKey,
    reason: 'follow',
    mutationFn: (viewerId, active: boolean) => setFollow(viewerId, userId, active),
    optimistic: (active) =>
      queryClient.setQueryData<Creator | null>(queryKey, (old) =>
        !old || old.followedByViewer === active
          ? old
          : {
              ...old,
              followedByViewer: active,
              followerCount: Math.max(0, old.followerCount + (active ? 1 : -1)),
            }
      ),
    // Your own profile's "following" count changes too.
    alsoInvalidate: [['prompts', 'feed', 'following'], ['creator', user?.id]],
    failure: 'The follow could not be saved. Please try again.',
    haptic: () => Haptics.selectionAsync(),
  });

  const creator = query.data;

  return {
    ...query,
    creator,
    isOwn: !!user && user.id === userId,
    toggleFollow: () => {
      if (!creator) return;
      const follow = !creator.followedByViewer;
      setFollowing(follow);
      // Signed out, the tap opened the sign in sheet and followed nobody.
      if (follow && user) void offerNotifications('followed');
    },
  };
}

/**
 * Follow and unfollow someone from a row in a list: Followers, Following, or
 * Activity's Follow back. Shares its queue with the profile's own Follow
 * button, so taps in different places stay in order. `queryKey` is the list
 * the row is in; `showFollowing` shows the change there at once, and the
 * list reloads from the server afterwards, which also undoes a failure.
 */
export function useFollowToggle({
  personId,
  following,
  queryKey,
  showFollowing,
}: {
  personId: string;
  following: boolean;
  queryKey: QueryKey;
  showFollowing: (active: boolean) => void;
}) {
  const { user } = useAuth();

  const setFollowing = useSocialMutation({
    key: ['follow', personId],
    queryKey,
    reason: 'follow',
    mutationFn: (viewerId, active: boolean) => setFollow(viewerId, personId, active),
    optimistic: showFollowing,
    // Their follower count, your following count, the other lists, Activity
    // and the Following feed.
    alsoInvalidate: [
      ['creator', personId],
      ['creator', user?.id],
      ['follows'],
      ['activity'],
      ['prompts', 'feed', 'following'],
    ],
    failure: 'The follow could not be saved. Please try again.',
    haptic: () => Haptics.selectionAsync(),
  });

  return () => {
    setFollowing(!following);
    if (!following && user) void offerNotifications('followed');
  };
}

/** useFollowToggle for a row in a Followers or Following list. */
export function useFollowPerson(person: FollowPerson, listKey: QueryKey) {
  const queryClient = useQueryClient();
  return useFollowToggle({
    personId: person.id,
    following: person.followedByViewer,
    queryKey: listKey,
    showFollowing: (active) =>
      queryClient.setQueryData<InfiniteData<FollowPerson[]>>(listKey, (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) =>
            page.map((row) => (row.id === person.id ? { ...row, followedByViewer: active } : row))
          ),
        }
      ),
  });
}
