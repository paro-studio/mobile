import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { dialog } from '@/components/dialog';
import { useAuth } from '@/hooks/use-auth';
import { getPromptText, recordCopy } from '@/services/prompts';

export type CopyState = 'idle' | 'copying' | 'copied';

/**
 * Copying a prompt, the same everywhere it is offered (the prompt page and a
 * card's long press sheet).
 *
 * Signed out it opens the sign in sheet, since the database will not hand the
 * text to anyone else. Signed in it fetches the text, puts it on the
 * clipboard, buzzes, reads "Copied" for a moment and counts the copy. The text
 * is never kept in state or shown.
 *
 * Returns whether the copy happened, so callers can follow up.
 */
export function useCopyPrompt() {
  const { user } = useAuth();
  const [state, setState] = useState<CopyState>('idle');
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const copy = async (promptId: string): Promise<boolean> => {
    if (!user) {
      router.push({ pathname: '/sign-in', params: { reason: 'copy' } });
      return false;
    }

    setState('copying');
    try {
      await Clipboard.setStringAsync(await getPromptText(promptId));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      recordCopy(promptId);
      setState('copied');
      resetTimer.current = setTimeout(() => setState('idle'), 1500);
      return true;
    } catch (error) {
      console.warn('Copy failed', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      dialog.alert('Could not copy', 'Check your connection and try again.');
      setState('idle');
      return false;
    }
  };

  return { copy, state };
}
