import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';

import { dialog } from '@/components/dialog';
import { useAuth } from '@/hooks/use-auth';
import { CARD_LISTS } from '@/lib/card-cache';
import { getBlockedIds, setBlock, setHiddenCreators } from '@/services/blocks';
import { setFollow } from '@/services/social';

/** The ids the viewer has blocked. One cached list, shared by everything below. */
function useBlockedIds() {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery({
    queryKey: ['blocks', userId],
    queryFn: () => getBlockedIds(userId!),
    enabled: !!userId,
  });
}

/**
 * Keeps the list queries leaving out whoever the viewer has blocked. Mounted
 * once, at the root.
 *
 * The feed starts loading at the same moment as the block list, so a first
 * page can arrive with a blocked creator still in it. When the list changes,
 * on load, on block or on unblock, the card lists are loaded again.
 */
export function useBlockSync() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data } = useBlockedIds();
  const applied = useRef('');

  useEffect(() => {
    const ids = user ? (data ?? []) : [];
    setHiddenCreators(ids);

    const signature = [...ids].sort().join(',');
    if (signature === applied.current) return;
    applied.current = signature;

    for (const queryKey of [...CARD_LISTS, ['related']]) {
      queryClient.invalidateQueries({ queryKey });
    }
  }, [queryClient, user, data]);
}

/** Whether the viewer has blocked this person, and the action to change it. */
export function useBlock(targetId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data } = useBlockedIds();

  const mutation = useMutation({
    mutationFn: async (active: boolean) => {
      await setBlock(user!.id, targetId, active);
      // Blocking someone you follow also unfollows them. If that part fails
      // the block still stands, and their prompts are hidden either way.
      if (active) await setFollow(user!.id, targetId, false).catch(() => {});
    },
    onSuccess: (_result, active) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.setQueryData<string[]>(['blocks', user?.id], (old = []) =>
        active ? [targetId, ...old.filter((id) => id !== targetId)] : old.filter((id) => id !== targetId)
      );
      queryClient.invalidateQueries({ queryKey: ['creator', targetId] });
      // Blocking also unfollows, so your own "following" count may change.
      queryClient.invalidateQueries({ queryKey: ['creator', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['blocked-accounts'] });
    },
    onError: (_error, active) =>
      dialog.alert(
        'Something went wrong',
        `This account could not be ${active ? 'blocked' : 'unblocked'}. Please try again.`
      ),
  });

  return {
    blocked: !!data?.includes(targetId),
    setBlocked: (active: boolean) => mutation.mutate(active),
    busy: mutation.isPending,
  };
}
