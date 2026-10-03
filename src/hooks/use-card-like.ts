import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';

import { dialog } from '@/components/dialog';
import { useAuth } from '@/hooks/use-auth';
import { findCard, patchCards } from '@/lib/card-cache';
import type { FeedPrompt } from '@/services/prompts';
import { setLike, type PromptSocial } from '@/services/social';

type Snapshot = Pick<FeedPrompt, 'likedByViewer' | 'likeCount'>;

/**
 * The heart on a card. Same rules as liking on the prompt page:
 *
 * - Signed out, it opens the sign in sheet and changes nothing
 * - The heart and count change at once, on every copy of the card and on the
 *   prompt page if it is open
 * - The request sends the state wanted, never "flip it", and shares a queue
 *   with the prompt page's like, so taps on either land in the order made
 * - If it fails, the card goes back to how it was and says so
 */
export function useCardLike(prompt: FeedPrompt) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = ['like', prompt.id];

  const apply = (change: Snapshot) => {
    patchCards(queryClient, prompt.id, change);
    queryClient.setQueriesData<PromptSocial>({ queryKey: ['prompt-social', prompt.id] }, (old) =>
      old && { ...old, liked: !!change.likedByViewer, likeCount: change.likeCount }
    );
  };

  const mutation = useMutation({
    mutationKey: key,
    // The same scope as the prompt page's like, so the two never race.
    scope: { id: JSON.stringify(key) },
    mutationFn: (active: boolean) => setLike(user!.id, prompt.id, active),
    onMutate: (active): Snapshot => {
      // The freshest copy, in case another screen changed it since this rendered.
      const current = findCard(queryClient, prompt.id) ?? prompt;
      const before = { likedByViewer: current.likedByViewer, likeCount: current.likeCount };
      if (!!current.likedByViewer !== active) {
        apply({ likedByViewer: active, likeCount: Math.max(0, current.likeCount + (active ? 1 : -1)) });
      }
      return before;
    },
    onError: (_error, _active, before) => {
      if (before) apply(before);
      dialog.alert('Something went wrong', 'Your like could not be saved. Please try again.');
    },
    onSettled: () => {
      // 1 is this one; anything more is still queued behind it.
      if (queryClient.isMutating({ mutationKey: key }) > 1) return;
      queryClient.invalidateQueries({ queryKey: ['prompt-social', prompt.id] });
      queryClient.invalidateQueries({ queryKey: ['library', 'liked'] });
    },
  });

  const toggle = () => {
    if (!user) {
      router.push({ pathname: '/sign-in', params: { reason: 'like' } });
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    mutation.mutate(!prompt.likedByViewer);
  };

  return { liked: !!prompt.likedByViewer, toggle };
}
