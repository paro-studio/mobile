/**
 * Likes, saves, follows and ratings.
 *
 * Every write sends the state the user wants, never "flip it". Web's old
 * toggle read the current state and inverted it, so a stale screen could
 * delete a like the user actually had. `true` upserts and ignores
 * duplicates, `false` deletes. Both are safe to repeat.
 *
 * Like counts and rating averages come from the prompt row, where database
 * triggers keep them current (web #140). Only the viewer's own like, save and
 * rating are looked up separately.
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
  const [counts, liked, saved, mine] = await Promise.all([
    supabase
      .from('prompts')
      .select('like_count, rating_count, rating_average')
      .eq('id', promptId)
      .maybeSingle(),
    viewerId
      ? supabase.from('likes').select('id').match({ user_id: viewerId, prompt_id: promptId }).maybeSingle()
      : null,
    viewerId
      ? supabase.from('saves').select('id').match({ user_id: viewerId, prompt_id: promptId }).maybeSingle()
      : null,
    viewerId
      ? supabase
          .from('prompt_ratings')
          .select('rating')
          .match({ user_id: viewerId, prompt_id: promptId })
          .maybeSingle()
      : null,
  ]);

  for (const result of [counts, liked, saved, mine]) {
    if (result?.error) throw result.error;
  }

  const average = counts.data?.rating_average;
  return {
    likeCount: counts.data?.like_count ?? 0,
    liked: !!liked?.data,
    saved: !!saved?.data,
    ratingAverage: average === null || average === undefined ? null : Number(average),
    ratingCount: counts.data?.rating_count ?? 0,
    myRating: mine?.data?.rating ?? null,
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
