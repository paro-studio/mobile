/**
 * Likes, saves, follows and ratings.
 *
 * Every write sends the state the user wants, never "flip it". Web's old
 * toggle read the current state and inverted it, so a stale screen could
 * delete a like the user actually had. `true` upserts and ignores
 * duplicates, `false` deletes. Both are safe to repeat.
 *
 * Like counts and rating averages are counted here from the rows, same as web,
 * because the database has no aggregate for them yet (web #96). Fine at this
 * size, since it is one prompt at a time.
 */

import { supabase } from '@/lib/supabase';

export type PromptSocial = {
  likeCount: number;
  liked: boolean;
  saved: boolean;
  /** Null when nobody has rated it yet. */
  ratingAverage: number | null;
  ratingCount: number;
  myRating: number | null;
};

/** Everything social about one prompt, for the viewer if signed in. */
export async function getPromptSocial(promptId: string, viewerId: string | undefined): Promise<PromptSocial> {
  const [likes, ratings, liked, saved] = await Promise.all([
    supabase.from('likes').select('*', { count: 'exact', head: true }).eq('prompt_id', promptId),
    supabase.from('prompt_ratings').select('user_id, rating').eq('prompt_id', promptId),
    viewerId
      ? supabase.from('likes').select('id').match({ user_id: viewerId, prompt_id: promptId }).maybeSingle()
      : null,
    viewerId
      ? supabase.from('saves').select('id').match({ user_id: viewerId, prompt_id: promptId }).maybeSingle()
      : null,
  ]);

  for (const result of [likes, ratings, liked, saved]) {
    if (result?.error) throw result.error;
  }

  const rows = ratings.data ?? [];
  const total = rows.reduce((sum, row) => sum + row.rating, 0);

  return {
    likeCount: likes.count ?? 0,
    liked: !!liked?.data,
    saved: !!saved?.data,
    ratingAverage: rows.length ? total / rows.length : null,
    ratingCount: rows.length,
    myRating: rows.find((row) => row.user_id === viewerId)?.rating ?? null,
  };
}

export async function setLike(userId: string, promptId: string, active: boolean) {
  const { error } = active
    ? await supabase
        .from('likes')
        .upsert({ user_id: userId, prompt_id: promptId }, { onConflict: 'user_id,prompt_id', ignoreDuplicates: true })
    : await supabase.from('likes').delete().match({ user_id: userId, prompt_id: promptId });
  if (error) throw error;
}

export async function setSave(userId: string, promptId: string, active: boolean) {
  const { error } = active
    ? await supabase
        .from('saves')
        .upsert({ user_id: userId, prompt_id: promptId }, { onConflict: 'user_id,prompt_id', ignoreDuplicates: true })
    : await supabase.from('saves').delete().match({ user_id: userId, prompt_id: promptId });
  if (error) throw error;
}

/** The database refuses following yourself, so the screens never offer it. */
export async function setFollow(followerId: string, followingId: string, active: boolean) {
  const { error } = active
    ? await supabase
        .from('follows')
        .upsert(
          { follower_id: followerId, following_id: followingId },
          { onConflict: 'follower_id,following_id', ignoreDuplicates: true }
        )
    : await supabase.from('follows').delete().match({ follower_id: followerId, following_id: followingId });
  if (error) throw error;
}

/** A whole number from 1 to 5. updated_at is left to the database trigger. */
export async function setRating(userId: string, promptId: string, rating: number) {
  const { error } = await supabase
    .from('prompt_ratings')
    .upsert(
      { user_id: userId, prompt_id: promptId, rating: Math.max(1, Math.min(5, Math.round(rating))) },
      { onConflict: 'user_id,prompt_id' }
    );
  if (error) throw error;
}

/** The ids of everyone the user follows, for the Following feed. */
export async function getFollowingIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('follows').select('following_id').eq('follower_id', userId);
  if (error) throw error;
  return data.map((row) => row.following_id);
}
