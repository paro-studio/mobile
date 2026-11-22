/**
 * Activity: who followed you, and who liked or rated your prompts.
 *
 * Nothing new is stored for this. Follows, likes and ratings are already
 * public rows with the time they were made, so the list is read straight from
 * them. That means it works whether or not notifications are on, it reaches
 * back before notifications existed, and an unlike or unfollow simply drops
 * out of it. Copies are not here: who copied a prompt is private.
 *
 * Blocked accounts are left out, the same way the feed leaves out their
 * prompts, and so are your own likes and ratings on your own prompts.
 */

import { supabase } from '@/lib/supabase';
import { hiddenCreators } from '@/services/blocks';

/** How far back the screen reaches, per kind. Enough for a long way down. */
const PER_KIND = 50;

const ACTOR = 'id, username, full_name, avatar_url';
const PROMPT = 'id, title, image_url, user_id';

export type Actor = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
};

export type ActivityPrompt = { id: string; title: string; imageUrl: string };

export type ActivityItem = { key: string; at: string; actor: Actor } & (
  /** `followingBack`: whether you follow them too, for the Follow back button. */
  | { kind: 'follow'; followingBack: boolean }
  | { kind: 'like'; prompt: ActivityPrompt }
  | { kind: 'rating'; prompt: ActivityPrompt; rating: number }
);

type ProfileRow = { id: string; username: string | null; full_name: string | null; avatar_url: string | null };
type PromptRow = { id: string; title: string; image_url: string };

const toActor = (row: ProfileRow): Actor => ({
  id: row.id,
  username: row.username,
  displayName: row.full_name || row.username || 'Someone',
  avatarUrl: row.avatar_url,
});

const toPrompt = (row: PromptRow): ActivityPrompt => ({ id: row.id, title: row.title, imageUrl: row.image_url });

/** Follows, likes and ratings, newest first, all three kinds mixed. */
export async function getActivity(userId: string): Promise<ActivityItem[]> {
  const hidden = hiddenCreators();

  let follows = supabase
    .from('follows')
    .select(`id, created_at, actor:profiles!follows_follower_id_fkey(${ACTOR})`)
    .eq('following_id', userId)
    .neq('follower_id', userId);
  // The prompt is an inner join, so only likes on this user's own prompts
  // come back.
  let likes = supabase
    .from('likes')
    .select(`id, created_at, actor:profiles!likes_user_id_fkey(${ACTOR}), prompt:prompts!inner(${PROMPT})`)
    .eq('prompt.user_id', userId)
    .neq('user_id', userId);
  let ratings = supabase
    .from('prompt_ratings')
    .select(
      `id, created_at, rating, actor:profiles!prompt_ratings_user_id_fkey(${ACTOR}), prompt:prompts!inner(${PROMPT})`
    )
    .eq('prompt.user_id', userId)
    .neq('user_id', userId);

  if (hidden) {
    follows = follows.not('follower_id', 'in', hidden);
    likes = likes.not('user_id', 'in', hidden);
    ratings = ratings.not('user_id', 'in', hidden);
  }

  const [followRows, likeRows, ratingRows] = await Promise.all([
    follows.order('created_at', { ascending: false }).limit(PER_KIND),
    likes.order('created_at', { ascending: false }).limit(PER_KIND),
    ratings.order('created_at', { ascending: false }).limit(PER_KIND),
  ]);
  for (const result of [followRows, likeRows, ratingRows]) {
    if (result.error) throw result.error;
  }

  const followingBack = await followsAmong(
    userId,
    (followRows.data ?? []).flatMap((row) => (row.actor ? [row.actor.id] : []))
  );

  const items: ActivityItem[] = [
    ...(followRows.data ?? []).flatMap((row) =>
      row.actor
        ? [
            {
              kind: 'follow' as const,
              key: `f${row.id}`,
              at: row.created_at,
              actor: toActor(row.actor),
              followingBack: followingBack.has(row.actor.id),
            },
          ]
        : []
    ),
    ...(likeRows.data ?? []).flatMap((row) =>
      row.actor && row.prompt
        ? [
            {
              kind: 'like' as const,
              key: `l${row.id}`,
              at: row.created_at,
              actor: toActor(row.actor),
              prompt: toPrompt(row.prompt),
            },
          ]
        : []
    ),
    ...(ratingRows.data ?? []).flatMap((row) =>
      row.actor && row.prompt
        ? [
            {
              kind: 'rating' as const,
              key: `r${row.id}`,
              at: row.created_at,
              actor: toActor(row.actor),
              prompt: toPrompt(row.prompt),
              rating: row.rating,
            },
          ]
        : []
    ),
  ];

  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/**
 * Which of these people the user follows, in one request. If it fails, the
 * buttons just offer Follow back, and tapping one is safe: following someone
 * you already follow changes nothing.
 */
async function followsAmong(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', userId)
    .in('following_id', [...new Set(ids)]);
  if (error) return new Set();
  return new Set(data.map((row) => row.following_id));
}

/**
 * When the newest follow, like or rating arrived, for the dot on the bell.
 * Three one-row requests, far lighter than loading the list itself. Null when
 * there has never been any.
 */
export async function getLatestActivityAt(userId: string): Promise<string | null> {
  const hidden = hiddenCreators();

  let follows = supabase.from('follows').select('created_at').eq('following_id', userId).neq('follower_id', userId);
  let likes = supabase
    .from('likes')
    .select('created_at, prompt:prompts!inner(user_id)')
    .eq('prompt.user_id', userId)
    .neq('user_id', userId);
  let ratings = supabase
    .from('prompt_ratings')
    .select('created_at, prompt:prompts!inner(user_id)')
    .eq('prompt.user_id', userId)
    .neq('user_id', userId);

  if (hidden) {
    follows = follows.not('follower_id', 'in', hidden);
    likes = likes.not('user_id', 'in', hidden);
    ratings = ratings.not('user_id', 'in', hidden);
  }

  const results = await Promise.all(
    [follows, likes, ratings].map((query) => query.order('created_at', { ascending: false }).limit(1))
  );

  let latest: string | null = null;
  for (const { data, error } of results) {
    if (error) throw error;
    const at = data?.[0]?.created_at;
    if (at && (!latest || Date.parse(at) > Date.parse(latest))) latest = at;
  }
  return latest;
}
