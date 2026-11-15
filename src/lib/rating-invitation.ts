/**
 * The "How accurate was this prompt?" invitation after a copy, shown at most
 * once per account per prompt, like web's useCopyRatingInvitation (web #130).
 *
 * Nothing in the product used to ask for a rating, which is why most prompts
 * have no rating yet. The moment after a copy is when someone has an opinion.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const shown = new Set<string>();

const keyFor = (userId: string, promptId: string) => `paro:rating-invitation:${userId}:${promptId}`;

/**
 * True the first time for this account and prompt, and marks it as shown, so
 * every later call is false. A storage failure counts as not shown yet: the
 * worst case is asking twice, never crashing the copy that triggered it.
 */
export async function claimRatingInvitation(userId: string, promptId: string): Promise<boolean> {
  const key = keyFor(userId, promptId);
  if (shown.has(key)) return false;
  shown.add(key);

  try {
    if ((await AsyncStorage.getItem(key)) === '1') return false;
    await AsyncStorage.setItem(key, '1');
  } catch {
    // Keep the in-memory record.
  }
  return true;
}
