/**
 * The two pieces of WebCrypto supabase-js needs for the PKCE sign in, which
 * Hermes does not have. Without them it falls back to Math.random() for the
 * code verifier and sends it in plain instead of hashed, which defeats the
 * point of PKCE. expo-crypto provides both natively.
 *
 * Imported by lib/supabase.ts before the client is created. Leaves anything
 * already present alone, so it is a no op on web.
 */

import * as Crypto from 'expo-crypto';

const existing = (globalThis as { crypto?: Partial<Crypto> }).crypto ?? {};

const polyfill = {
  ...existing,
  getRandomValues:
    existing.getRandomValues?.bind(existing) ??
    ((array: Parameters<typeof Crypto.getRandomValues>[0]) => Crypto.getRandomValues(array)),
  subtle: existing.subtle ?? {
    digest: (algorithm: string, data: BufferSource) => {
      if (algorithm !== 'SHA-256') throw new Error(`Unsupported digest: ${algorithm}`);
      return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
    },
  },
};

Object.defineProperty(globalThis, 'crypto', { value: polyfill, configurable: true });
