/**
 * Sign in, sign out and the profile that goes with an account.
 *
 * Same Supabase Google provider as the website, so nothing changes on the
 * Google side. What differs is the round trip: web redirects the whole page,
 * here Google opens in an in-app browser session and comes back through a deep
 * link, which the session catches before the router sees it.
 *
 * The redirect has to be on the Supabase allowed redirect URLs list or Google
 * sign in fails. In Expo Go it is an exp:// address, in a real build paro://.
 */

import type { User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { signInErrorMessage } from "@/lib/sign-in-errors";
import { supabase } from "@/lib/supabase";

export type Profile = {
  id: string;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  verified: boolean;
  /** An approved creator. Posting is for creators and verified accounts. */
  isCreator: boolean;
};

type ProfileRow = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  verified: boolean;
  is_creator: boolean;
};

const PROFILE_COLUMNS = "id, username, full_name, avatar_url, verified, is_creator";

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    verified: row.verified,
    // Absent only in a profile cached by an older version of the app.
    isCreator: row.is_creator ?? false,
  };
}

/**
 * The Google sign in under way, if any. Starting a second one would replace
 * the first one's PKCE code verifier on the phone, and whichever came back
 * first would then fail with "code challenge does not match". So a second tap,
 * from any button, waits for the first instead.
 */
let googleFlow: Promise<"signed_in" | "cancelled"> | null = null;

/** Whether a Google sign in started in this run of the app is still open. */
export function isGoogleSignInRunning() {
  return googleFlow !== null;
}

/** 'cancelled' covers the user closing the browser, which is not an error. */
export function signInWithGoogle(): Promise<"signed_in" | "cancelled"> {
  googleFlow ??= runGoogleSignIn().finally(() => {
    googleFlow = null;
  });
  return googleFlow;
}

async function runGoogleSignIn(): Promise<"signed_in" | "cancelled"> {
  const redirectTo = Linking.createURL("auth/callback");
  // If sign in lands on the website instead of the app, Supabase refused this
  // address. A private IP here (Expo Go on Wi-Fi) is the usual reason.
  if (__DEV__) console.log("Google sign in will return to", redirectTo);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return "cancelled";

  const params = returnParams(result.url);
  // Names only, never values: the values can be live login tokens.
  if (__DEV__) console.log("Google sign in came back with", Object.keys(params).join(", "));
  await finishSignIn(params);
  return "signed_in";
}

/**
 * The parameters on the address sign in came back to. The code arrives after
 * the "?", but Supabase reports some failures after the "#" instead, so both
 * are read; otherwise the real reason is lost and the user only sees "no code".
 */
export function returnParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const [beforeHash, hash = ""] = url.split("#");
  const query = beforeHash.split("?")[1] ?? "";
  for (const part of [query, hash]) {
    new URLSearchParams(part).forEach((value, key) => {
      params[key] = value;
    });
  }
  return params;
}

/** One exchange per code, however many paths deliver it. */
const exchanges = new Map<string, Promise<void>>();

/**
 * Swaps the code Google sent back for a session.
 *
 * Two paths can deliver the code. Normally the in-app browser session above
 * catches it. But on Android, Expo Go sometimes treats the exp:// return link
 * as "open this project" and restarts the app, and the waiting session above
 * is lost with it. Then the link arrives at the auth/callback screen instead,
 * which calls this. The PKCE verifier is in the session storage on the device,
 * so it survives the restart. Both paths can fire for the same code, and a
 * code only works once, so the exchange is shared.
 */
export function finishSignIn(params: Record<string, string | string[] | undefined>) {
  const code = params.code;

  if (typeof code !== "string") {
    const reason = params.error_description ?? params.error;
    return Promise.reject(
      new Error(typeof reason === "string" ? reason : "Google did not return a sign in code."),
    );
  }

  let exchange = exchanges.get(code);
  if (!exchange) {
    exchange = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) throw new Error(signInErrorMessage(error.message));
    });
    exchanges.set(code, exchange);
  }
  return exchange;
}

/**
 * Email and password sign in, for Google Play's review account only. Google
 * asks reviewers to "verify it's you" on their test phones, which they cannot
 * do, so they get an account that does not go through Google. The form is
 * hidden in the app, and the database refuses new email accounts other than
 * that one (web repo, 20261127000000_google_only_signups.sql).
 */
export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(signInErrorMessage(error.message));
}

/**
 * If the server cannot revoke the session (offline, expired token), drop the
 * stored one anyway, or the next app open silently signs the user back in.
 * Same as web.
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: "local" });
}

/** The database only accepts a Google photo from these hosts in avatar_url. */
const GOOGLE_PHOTO = /^https:\/\/lh[0-9]\.googleusercontent\.com\//;

/**
 * Read the signed in user's profile, creating it on first sign in. There is no
 * database trigger for this, the app does it, same as web.
 *
 * The Google name and photo are copied over only when the database will take
 * them. A photo from anywhere else would fail the insert with 23514 and leave
 * the account with no profile at all, which is worse than no photo.
 */
export async function ensureProfile(user: User): Promise<Profile> {
  const existing = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  if (existing.error) throw existing.error;
  if (existing.data) return toProfile(existing.data);

  const meta = user.user_metadata ?? {};
  const name =
    typeof meta.full_name === "string"
      ? meta.full_name.trim().slice(0, 100)
      : "";
  const photo = typeof meta.avatar_url === "string" ? meta.avatar_url : "";

  const created = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      full_name: name || null,
      avatar_url: GOOGLE_PHOTO.test(photo) ? photo : null,
    })
    .select(PROFILE_COLUMNS)
    .single();

  // 23505: created by another run a moment ago, so read that one.
  if (created.error?.code === "23505") return ensureProfile(user);
  if (created.error) throw created.error;
  return toProfile(created.data);
}

export const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is taken. Try another.");
  }
}

export async function completeProfile(
  userId: string,
  { username, fullName }: { username: string; fullName: string },
): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ username, full_name: fullName.trim() || null })
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error?.code === "23505") throw new UsernameTakenError();
  if (error) throw error;
  return toProfile(data);
}

/**
 * Deletes the signed in account, everything it owns, and its uploaded files,
 * through the delete-account Edge Function in the web repo
 * (supabase/functions/delete-account). Only the server can do this: deleting
 * the login needs the service role key, which never ships in the app.
 *
 * Afterwards the session is dead on the server, so the caller signs out
 * locally.
 */
export async function deleteAccount() {
  const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (!error) return;

  // The function answers with { error: "..." } written for the user.
  const response = (error as { context?: Response }).context;
  const body = await response?.json?.().catch(() => null);
  throw new Error(
    typeof body?.error === "string" ? body.error : "Could not delete your account. Try again.",
  );
}
