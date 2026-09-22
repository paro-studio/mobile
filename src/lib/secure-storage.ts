/**
 * Session storage for Supabase auth.
 *
 * SecureStore caps a single value at about 2KB and a Supabase session is bigger
 * than that, so storing the session in it directly fails once the JWT grows.
 * Instead we keep a random AES key per storage key in SecureStore and the
 * encrypted session in AsyncStorage, which has no size limit. This is the
 * pattern Supabase documents for Expo.
 *
 * The key never leaves the device keychain, so a copy of the AsyncStorage file
 * on its own is useless.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import aesjs from 'aes-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/** SecureStore keys may only contain letters, digits, dot, dash and underscore. */
function keychainKeyFor(storageKey: string) {
  return storageKey.replace(/[^A-Za-z0-9._-]/g, '_');
}

async function encrypt(storageKey: string, value: string) {
  const key = Crypto.getRandomBytes(32);
  const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));
  const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes(value));

  await SecureStore.setItemAsync(
    keychainKeyFor(storageKey),
    aesjs.utils.hex.fromBytes(key)
  );

  return aesjs.utils.hex.fromBytes(encrypted);
}

async function decrypt(storageKey: string, value: string) {
  const keyHex = await SecureStore.getItemAsync(keychainKeyFor(storageKey));
  if (!keyHex) return null;

  const cipher = new aesjs.ModeOfOperation.ctr(
    aesjs.utils.hex.toBytes(keyHex),
    new aesjs.Counter(1)
  );

  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(value)));
}

export const SecureSessionStorage = {
  async getItem(key: string) {
    const encrypted = await AsyncStorage.getItem(key);
    if (!encrypted) return null;

    try {
      return await decrypt(key, encrypted);
    } catch {
      // A missing or mismatched key means the stored session is unreadable.
      // Drop it rather than throwing: the user signs in again, which is the
      // same outcome as an expired session.
      await this.removeItem(key);
      return null;
    }
  },

  async setItem(key: string, value: string) {
    await AsyncStorage.setItem(key, await encrypt(key, value));
  },

  async removeItem(key: string) {
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(keychainKeyFor(key));
  },
};
