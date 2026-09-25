/**
 * The appearance setting: follow the phone, or always light or dark.
 *
 * Web forces dark and ignores the system. On a phone the reverse is right:
 * default to the phone's setting, with an override in Settings.
 *
 * The override is applied with Appearance.setColorScheme, so useColorScheme()
 * and therefore useTheme() pick it up everywhere, along with native parts like
 * alerts and the keyboard. Saved on the phone, and applied at startup while
 * the splash is still up, so the wrong theme never flashes.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type AppearanceChoice = 'system' | 'light' | 'dark';

const KEY = 'paro:appearance';

let current: AppearanceChoice = 'system';
const listeners = new Set<() => void>();

function apply(choice: AppearanceChoice) {
  current = choice;
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
  listeners.forEach((listener) => listener());
}

/** Reads the saved choice. Called once from the root layout. */
export async function loadAppearance() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') apply(saved);
  } catch {
    // Nothing saved, or storage unavailable: follow the phone.
  }
}

export function setAppearance(choice: AppearanceChoice) {
  apply(choice);
  AsyncStorage.setItem(KEY, choice).catch(() => {});
}

export function useAppearance(): AppearanceChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current
  );
}
