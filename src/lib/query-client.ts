/**
 * The query cache, and the part of it that is kept on the phone.
 *
 * Offline: saved prompts are the thing people want on a train, so the Library
 * lists are saved to disk, along with the unfiltered feed so the app opens on
 * the last feed instead of a skeleton. The images
 * come from expo-image's own disk cache, so a saved prompt you have seen once
 * shows its picture offline too.
 *
 * Nothing else is saved. The prompt text is never in the cache at all, drafts
 * of your own prompts are not persisted, and sign out clears the cache, which
 * also clears the saved copy, so the next person on the phone sees nothing.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, type Query } from '@tanstack/react-query';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Same cache settings as web, and for the same reasons. The zero staleTime
 * default marked every result stale on arrival, so the cache filled but never
 * served and returning to the feed refetched in full every time.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      retry: 1,
    },
  },
});

// Kept in memory as long as on disk. Otherwise a restored Library that is not
// opened within 5 minutes is dropped, and with it the saved copy.
queryClient.setQueryDefaults(['library'], { gcTime: WEEK });
queryClient.setQueryDefaults(['prompts', 'feed'], { gcTime: WEEK });
queryClient.setQueryDefaults(['blocks'], { gcTime: WEEK, retry: 3 });

/** The Library lists, the feed without tag filters, and the block list. */
function keepOffline(query: Query) {
  if (query.state.status !== 'success') return false;
  const [scope, kind, , tags] = query.queryKey;
  // The block list too, so a blocked creator is left out from the first
  // request after a restart instead of only once the list has loaded again.
  if (scope === 'library' || scope === 'blocks') return true;
  return scope === 'prompts' && kind === 'feed' && Array.isArray(tags) && tags.length === 0;
}

export const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: AsyncStorage,
    key: 'paro:query-cache',
    throttleTime: 1000,
  }),
  maxAge: WEEK,
  // Bump when the shape of a cached row changes, so old saved data is dropped
  // instead of rendered wrong.
  buster: '2',
  // Taps waiting for a connection are not saved: after a restart there would
  // be nothing to run them with, so they would be dropped silently anyway.
  dehydrateOptions: { shouldDehydrateQuery: keepOffline, shouldDehydrateMutation: () => false },
};
