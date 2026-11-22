/**
 * Public profiles. Anyone can read any profile, signed in or not.
 */

import { supabase } from '@/lib/supabase';
import { INVALID_ID } from '@/services/prompts';

export type Creator = {
  id: string;
  username: string | null;
  displayName: string;
  /** What is stored, which may be empty. displayName falls back to the username. */
  fullName: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
  verified: boolean;
  /** An approved creator, who can post. */
  isCreator: boolean;
  promptCount: number;
  followerCount: number;
  followingCount: number;
  /** Whether the viewer follows them. Always false signed out. */
  followedByViewer: boolean;
};

/** Null when there is no such profile, so the screen can say so. */
export async function getCreator(userId: string, viewerId: string | undefined): Promise<Creator | null> {
  const count = { count: 'exact', head: true } as const;

  // Follower and following counts live on the profile row, kept current by
  // database triggers (web #140). Prompts have no counter, so they are counted.
  const [profile, prompts, followed] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, full_name, avatar_url, cover_url, bio, verified, is_creator, follower_count, following_count')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('prompts').select('id', count).eq('user_id', userId),
    viewerId && viewerId !== userId
      ? supabase.from('follows').select('id').match({ follower_id: viewerId, following_id: userId }).maybeSingle()
      : null,
  ]);

  for (const result of [profile, prompts, followed]) {
    // A link whose id is not a uuid: no such profile, nothing to retry.
    if (result?.error?.code === INVALID_ID) return null;
    if (result?.error) throw result.error;
  }
  if (!profile.data) return null;

  const row = profile.data;
  return {
    id: row.id,
    username: row.username,
    displayName: row.full_name || row.username || 'Unknown',
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    coverUrl: row.cover_url,
    bio: row.bio,
    verified: row.verified,
    isCreator: row.is_creator,
    promptCount: prompts.count ?? 0,
    followerCount: row.follower_count ?? 0,
    followingCount: row.following_count ?? 0,
    followedByViewer: !!followed?.data,
  };
}

export type ProfileEdits = {
  username: string;
  fullName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
};

export class ProfileFieldError extends Error {}

/**
 * Saves the edit profile form. The database checks every field; the form
 * checks the same first, so these errors are a backstop. updated_at is the trigger's job, and verified is never sent.
 */
export async function updateProfile(userId: string, edits: ProfileEdits) {
  const { error } = await supabase
    .from('profiles')
    .update({
      username: edits.username,
      full_name: edits.fullName.trim() || null,
      bio: edits.bio.trim() || null,
      avatar_url: edits.avatarUrl,
      cover_url: edits.coverUrl,
    })
    .eq('id', userId);

  if (error?.code === '23505') throw new ProfileFieldError('That username is taken. Try another.');
  if (error?.code === '23514') throw new ProfileFieldError('One of the fields is not allowed. Check and try again.');
  if (error) throw error;
}

export type CreatorResult = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
};

/** Creators whose username or name contains the words, for Search. */
export async function searchCreators(words: string): Promise<CreatorResult[]> {
  if (!words) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, verified')
    .not('username', 'is', null)
    .or(`username.ilike.%${words}%,full_name.ilike.%${words}%`)
    .order('verified', { ascending: false })
    .limit(8);

  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.full_name || row.username || 'Unknown',
    avatarUrl: row.avatar_url,
    verified: row.verified,
  }));
}
