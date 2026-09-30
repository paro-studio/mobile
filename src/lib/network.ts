/**
 * Whether the phone is online, for the offline banner and for React Query.
 *
 * Told about the connection, React Query stops retrying while offline instead
 * of piling up errors: queries wait and refresh by themselves on reconnect, and
 * a like or save tapped offline is sent once the phone is back online. Saved
 * and already loaded prompts keep showing from the cache meanwhile.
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

/** Connected, and not known to be cut off. Unknown reachability counts as online. */
const isOnline = (state: NetworkState) =>
  state.isConnected !== false && state.isInternetReachable !== false;

/** Call once at startup, before the first query runs. */
export function watchNetwork() {
  if (!available) return;
  const Network = require('expo-network') as typeof import('expo-network');

  onlineManager.setEventListener((setOnline) => {
    Network.getNetworkStateAsync()
      .then((state) => setOnline(isOnline(state)))
      .catch(() => {});
    const subscription = Network.addNetworkStateListener((state) => setOnline(isOnline(state)));
    return () => subscription.remove();
  });
}

/** True while React Query considers the phone offline. */
export function useIsOffline() {
  return !useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline()
  );
}
