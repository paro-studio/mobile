import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/hooks/use-auth';
import { onNotificationReceived } from '@/lib/notifications';
import { getLatestActivityAt } from '@/services/activity';

/**
 * The dot on the bell: something new since Activity was last opened.
 *
 * "Last opened" is kept on the phone, per account, as the time of the newest
 * row that was on screen then. A server time, not the phone's clock, so a
 * phone set a few minutes wrong cannot hide or invent a dot. On a phone that
 * has never opened Activity, any activity at all shows the dot once.
 */

const seenKey = (userId: string) => `paro:activity-seen:${userId}`;

export const activityLatestKey = (userId: string | undefined) => ['activity-latest', userId] as const;
const activitySeenKey = (userId: string | undefined) => ['activity-seen', userId] as const;

/** The newest row's time when Activity was last opened, or null if never. */
export function useActivitySeen() {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery({
    queryKey: activitySeenKey(userId),
    queryFn: async () => (await AsyncStorage.getItem(seenKey(userId!)).catch(() => null)) ?? null,
    enabled: !!userId,
    staleTime: Infinity,
  });
}

/** Called by the Activity screen once it shows its rows. */
export function useMarkActivitySeen() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;

  return (newestAt: string) => {
    if (!userId) return;
    queryClient.setQueryData(activitySeenKey(userId), newestAt);
    // The dot also clears for whatever was newest, even if the bell's own
    // check is older than the list just loaded.
    queryClient.setQueryData(activityLatestKey(userId), newestAt);
    void AsyncStorage.setItem(seenKey(userId), newestAt).catch(() => {});
  };
}

/** True when there is activity newer than the last visit. */
export function useActivityDot(): boolean {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;

  const latest = useQuery({
    queryKey: activityLatestKey(userId),
    queryFn: () => getLatestActivityAt(userId!),
    enabled: !!userId,
  });
  const seen = useActivitySeen();

  // Checked again when the app comes back to the front, and when a
  // notification arrives while it is open: both mean something may be new.
  useEffect(() => {
    if (!userId) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: activityLatestKey(userId) });
    const appState = AppState.addEventListener('change', (next) => next === 'active' && refresh());
    const stopListening = onNotificationReceived(refresh);
    return () => {
      appState.remove();
      stopListening();
    };
  }, [queryClient, userId]);

  if (!latest.data || seen.isPending) return false;
  return !seen.data || Date.parse(latest.data) > Date.parse(seen.data);
}
