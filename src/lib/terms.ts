/**
 * Whether this account has agreed to the Terms of Use and Community
 * Guidelines on this phone. Google Play requires that people accept the rules
 * before they can post, so Create asks once, before the first post.
 *
 * Kept on the phone, per account. Signing in on a new phone asks again, which
 * is fine: agreeing twice costs one tap.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { SITE_URL } from '@/lib/share';

export const TERMS_URL = `${SITE_URL}/terms`;
export const GUIDELINES_URL = `${SITE_URL}/guidelines`;
export const PRIVACY_URL = `${SITE_URL}/privacy`;

/**
 * The date of the terms agreed to. Change it when the terms change in a way
 * people should accept again, and everyone is asked once more.
 */
const TERMS_VERSION = '2026-10-03';

const keyFor = (userId: string) => `paro:terms-accepted:${userId}`;

/** A storage failure counts as not agreed, so the question is asked again. */
export async function hasAcceptedTerms(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(keyFor(userId))) === TERMS_VERSION;
  } catch {
    return false;
  }
}

export async function acceptTerms(userId: string) {
  try {
    await AsyncStorage.setItem(keyFor(userId), TERMS_VERSION);
  } catch {
    // Agreed for this session either way; it just asks again next time.
  }
}
