/**
 * Recent searches, kept only on this phone. Newest first, no
 * duplicates, at most 8. Signing out does not clear them: they are about the
 * device, not the account, and hold nothing the account owns.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'paro:recent-searches';
const MAX = 8;

export async function getRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

async function save(list: string[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
  return list;
}

export async function addRecentSearch(query: string) {
  const clean = query.trim();
  if (!clean) return getRecentSearches();
  const current = await getRecentSearches();
  const rest = current.filter((item) => item.toLowerCase() !== clean.toLowerCase());
  return save([clean, ...rest].slice(0, MAX));
}

export async function removeRecentSearch(query: string) {
  return save((await getRecentSearches()).filter((item) => item !== query));
}
