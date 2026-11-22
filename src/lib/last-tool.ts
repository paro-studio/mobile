/**
 * The AI tool a creator last posted with, kept on the phone per account, so
 * the next post starts with it picked. Most creators stick to one tool.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const keyFor = (userId: string) => `paro:last-tool:${userId}`;

/** Null when this account has not posted from this phone. */
export async function getLastTool(userId: string): Promise<string | null> {
  return AsyncStorage.getItem(keyFor(userId)).catch(() => null);
}

export async function setLastTool(userId: string, tool: string) {
  await AsyncStorage.setItem(keyFor(userId), tool).catch(() => {});
}
