/**
 * Sharing a prompt through the phone's own share sheet.
 *
 * Only the title and the link, never the prompt text: copying the text
 * requires an account, same as on the website.
 */

import { Platform, Share } from 'react-native';

export const SITE_URL = 'https://www.parostudios.in';

/** The community Discord, the same invite the website links to. */
export const DISCORD_URL = 'https://discord.com/invite/zNZ3TAwy73';

/** Where support mail goes, the same address the website and the store listing give. */
export const SUPPORT_EMAIL = 'parostudio2026@gmail.com';

export const promptUrl =(id: string) => `${SITE_URL}/prompt/${id}`;

export const profileUrl = (id: string) => `${SITE_URL}/profile/${id}`;

/**
 * iOS shows the url as a link preview when given separately. Android has no
 * url field, so the link goes in the message.
 */
function share(text: string, url: string, title: string) {
  return Share.share(
    Platform.OS === 'ios' ? { message: text, url } : { message: `${text}\n${url}`, title }
  );
}

export async function sharePrompt({ id, title }: { id: string; title: string }) {
  await share(`${title}, a prompt on Paro Studio`, promptUrl(id), title);
}

/**
 * The same address the website uses, so it opens the app for anyone who has
 * it (the Android app links cover /profile/) and the website for everyone else.
 */
export async function shareProfile({ id, name }: { id: string; name: string }) {
  await share(`${name} on Paro Studio`, profileUrl(id), name);
}
