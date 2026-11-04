/**
 * Whether the phone is online, for the offline banner and for React Query.
 *
 * Told about the connection, React Query stops retrying while offline instead
 * of piling up errors: queries wait and refresh by themselves on reconnect, and
 * a like or save tapped offline is sent once the phone is back online. Saved
 * and already loaded prompts keep showing from the cache meanwhile.
 *
 * The phone's own report is not believed on its word. On some Android phones
 * expo-network says "not connected" while the connection is fine (it reports
 * that whenever it cannot read the network's details), and going by it alone
 * paused every request: an empty feed and a sign in that never finished, on a
 * phone with working Wi-Fi. So "offline" only counts once a real request has
 * failed as well, and while offline the app keeps checking and comes back by
 * itself. A wrong "online" costs nothing: requests simply fail and retry as
 * they would without any of this.
 *
 * expo-network is native, and builds made before it was added do not have it.
 * Importing it there would crash the app on launch, so it is only loaded when
 * the native side exists; without it the app simply behaves as always online.
 */

import { onlineManager } from '@tanstack/react-query';
import { requireOptionalNativeModule } from 'expo';
import { useSyncExternalStore } from 'react';

type NetworkState = { isConnected?: boolean; isInternetReachable?: boolean };

const available = requireOptionalNativeModule('ExpoNetwork') != null;

/** Any answer from here, even an error status, proves the internet is there. */
const PROBE_URL = `${process.env.EXPO_PUBLIC_SUPABASE_URL?.trim()}/auth/v1/health`;
const PROBE_TIMEOUT_MS = 5000;
/** How often to look again while offline. */
const RECHECK_MS = 5000;

/** Connected, and not known to be cut off. Unknown reachability counts as online. */
const saysOnline = (state: NetworkState) =>
  state.isConnected !== false && state.isInternetReachable !== false;

/** One real request. True if the server answered at all. */
async function reachable(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(PROBE_URL, { method: 'HEAD', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Call once at startup, before the first query runs. */
export function watchNetwork() {
  if (!available) return;
  // Loaded only once the native side is known to exist (see above).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Network = require('expo-network') as typeof import('expo-network');

  onlineManager.setEventListener((setOnline) => {
    let stopped = false;
    let recheck: ReturnType<typeof setTimeout> | undefined;
    // Each report replaces the one before; a slow check for an old report
    // must not overwrite the answer for a newer one.
    let latest = 0;

    const apply = async (state: NetworkState) => {
      const mine = ++latest;
      clearTimeout(recheck);

      const online = saysOnline(state) || (await reachable());
      if (stopped || mine !== latest) return;

      setOnline(online);
      if (!online) recheck = setTimeout(() => apply(state), RECHECK_MS);
    };

    Network.getNetworkStateAsync().then(apply).catch(() => {});
    const subscription = Network.addNetworkStateListener(apply);

    return () => {
      stopped = true;
      clearTimeout(recheck);
      subscription.remove();
    };
  });
}

/** True while React Query considers the phone offline. */
export function useIsOffline() {
  return !useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline()
  );
}
