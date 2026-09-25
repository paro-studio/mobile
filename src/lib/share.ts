/**
 * Sharing a prompt through the phone's own share sheet.
 *
 * Only the title and the link, never the prompt text: copying the text
 * requires an account, same as on the website.
 */

import { Platform, Share } from 'react-native';

export const SITE_URL = 'https://www.parostudios.in';

export const promptUrl = (id: string) => `${SITE_URL}/prompt/${id}`;

export async function sharePrompt({ id, title }: { id: string; title: string }) {
  const url = promptUrl(id);
  const text = `${title}, a prompt on Paro Studio`;

  // iOS shows the url as a link preview when given separately. Android has no
  // url field, so the link goes in the message.
  await Share.share(
    Platform.OS === 'ios' ? { message: text, url } : { message: `${text}\n${url}`, title }
  );
}
