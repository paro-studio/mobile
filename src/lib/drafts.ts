/**
 * Drafts of a new prompt, kept on the phone, since phone uploads get
 * interrupted constantly. One draft per account, saved as the user types and
 * removed once the prompt is posted or the draft is discarded.
 *
 * The draft holds the user's own prompt text, on their own phone, which is
 * fine: it is theirs, and it never leaves the device until they post it.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';

import type { PickedImage } from '@/services/storage';

export type Draft = {
  title: string;
  prompt: string;
  tool: string;
  customTool: string;
  tags: string[];
  image: PickedImage | null;
};

const keyFor = (userId: string) => `paro:draft:${userId}`;

export function isEmptyDraft(draft: Draft) {
  return (
    !draft.image &&
    !draft.title.trim() &&
    !draft.prompt.trim() &&
    !draft.customTool.trim() &&
    draft.tags.length === 0
  );
}

export async function loadDraft(userId: string): Promise<Draft | null> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    // The picked image lives in the app's cache, which the phone may have
    // cleared since. Keep the text, drop an image that is gone.
    if (draft.image && !new File(draft.image.uri).exists) draft.image = null;
    return isEmptyDraft(draft) ? null : draft;
  } catch {
    return null;
  }
}

export function saveDraft(userId: string, draft: Draft) {
  const write = isEmptyDraft(draft)
    ? AsyncStorage.removeItem(keyFor(userId))
    : AsyncStorage.setItem(keyFor(userId), JSON.stringify(draft));
  return write.catch(() => {});
}

export function clearDraft(userId: string) {
  return AsyncStorage.removeItem(keyFor(userId)).catch(() => {});
}
