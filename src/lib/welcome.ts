/**
 * Whether the welcome screen has been passed on this phone. It greets someone
 * opening Paro for the first time, once, and never comes back after they
 * continue as a guest or sign in.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'paro:welcome-closed';

/** A storage failure counts as closed: better to skip it than show it every open. */
export async function isWelcomeClosed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return true;
  }
}

export async function closeWelcome() {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // Closed for this session either way.
  }
}
