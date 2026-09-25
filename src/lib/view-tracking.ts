/**
 * Counts a prompt view at most once per 30 minutes on this phone, like web's
 * src/lib/viewTracking.ts. The database enforces the same window whatever the
 * app does; this only saves the request.
 *
 * Kept in memory for the session and in AsyncStorage across restarts, so
 * reopening the app on the same prompt does not count again.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { recordView } from '@/services/prompts';

const STORAGE_KEY = 'paro:viewed-prompts';
const WINDOW_MS = 30 * 60 * 1000;

let views: Record<string, number> | null = null;

async function load(): Promise<Record<string, number>> {
  if (views) return views;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    views = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    views = {};
  }
  return views!;
}

export async function trackView(promptId: string, now = Date.now()) {
  const stored = await load();
  const last = stored[promptId];
  if (typeof last === 'number' && now - last < WINDOW_MS) return;

  // Drop expired entries so the store does not grow forever.
  const next: Record<string, number> = {};
  for (const [id, time] of Object.entries(stored)) {
    if (typeof time === 'number' && now - time < WINDOW_MS) next[id] = time;
  }
  next[promptId] = now;
  views = next;

  recordView(promptId);
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}
