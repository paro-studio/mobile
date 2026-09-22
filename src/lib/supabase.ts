/**
 * The Supabase client. Same project and same anon key as the website, so the
 * same Row Level Security and column grants apply. There is no service role key
 * in this app and there never will be.
 *
 * Three differences from the web client, all forced by the platform:
 *
 * - sessions need a storage adapter, there is no localStorage on a phone
 * - detectSessionInUrl is off, there is no URL bar; Google sign in comes back
 *   through a deep link
 * - token refresh is driven by AppState, since a backgrounded app cannot run
 *   the refresh timer
 */

import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database.types';
import { SecureSessionStorage } from '@/lib/secure-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. ' +
      'Copy .env.example to .env.local and fill both in.'
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: SecureSessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Refresh tokens only while the app is in the foreground. Call once, from the
 * root layout.
 */
export function startSessionRefresh() {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });

  if (AppState.currentState === 'active') {
    supabase.auth.startAutoRefresh();
  }

  return () => {
    subscription.remove();
    supabase.auth.stopAutoRefresh();
  };
}

/**
 * Columns of `prompts` a signed out caller is allowed to read.
 *
 * The anon role cannot read `prompt`, so `select('*')` fails outright with
 * 42501 when signed out. Always list columns. The prompt text is fetched on its
 * own, only when someone taps Copy or the owner opens the edit form.
 */
export const PROMPT_COLUMNS =
  'id, user_id, title, image_url, ai_tool, tags, created_at, updated_at, view_count, copy_count';
