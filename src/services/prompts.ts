/**
 * Prompt queries.
 *
 * Everything the app sees above this file is camelCase. Web converts casing
 * three times between the database and the screen and its own README calls that
 * the most common bug in the codebase, so here rows are normalised once, right
 * here, and no layer above ever sees a snake_case key.
 *
 * The prompt text is not in any of these. The anon role cannot read the
 * `prompt` column at all, and web does not load it for lists or the detail page
 * even when signed in. It is fetched on its own when Copy is tapped.
 */

import { rankRelatedPrompts } from '@/lib/related-prompts';
import { PROMPT_COLUMNS, supabase } from '@/lib/supabase';
import { hiddenCreators } from '@/services/blocks';

export type FeedPrompt = {
  id: string;
  userId: string;
  title: string;
  imageUrl: string;
  aiTool: string;
  tags: string[];
  createdAt: string;
  viewCount: number;
  copyCount: number;
  likeCount: number;
  ratingCount: number;
  /** Null when nobody has rated it yet. */
  ratingAverage: number | null;
  /** Whether the signed in viewer liked it. Absent when signed out. */
  likedByViewer?: boolean;
  /** Null only if the profile row is missing, which the foreign key should prevent. */
  creator: {
    username: string | null;
    displayName: string;
    avatarUrl: string | null;
    verified: boolean;
  } | null;
};

type PromptRow = {
  id: string;
  user_id: string;
  title: string;
  image_url: string;
  ai_tool: string;
  tags: string[] | null;
  created_at: string;
  view_count: number;
  copy_count: number;
  like_count: number;
  rating_count: number;
  rating_average: number | string | null;
  creator: {
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
    verified: boolean;
  } | null;
};

/** The creator comes along in the same request, so a page of cards is one query. */
const FEED_COLUMNS = `${PROMPT_COLUMNS}, creator:profiles!prompts_user_id_fkey(username, full_name, avatar_url, verified)`;

function toFeedPrompt(row: PromptRow): FeedPrompt {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    imageUrl: row.image_url,
    aiTool: row.ai_tool,
    tags: row.tags ?? [],
    createdAt: row.created_at,
    viewCount: row.view_count,
    copyCount: row.copy_count,
    likeCount: row.like_count ?? 0,
    ratingCount: row.rating_count ?? 0,
    // numeric in Postgres, which can arrive as a string.
    ratingAverage: row.rating_average === null || row.rating_average === undefined ? null : Number(row.rating_average),
    creator: row.creator && {
      username: row.creator.username,
      // Same fallback as web's feed cards.
      displayName: row.creator.full_name || row.creator.username || 'Unknown',
      avatarUrl: row.creator.avatar_url,
      verified: row.creator.verified,
    },
  };
}

export const FEED_PAGE_SIZE = 20;

/**
 * Marks which cards the signed in viewer has liked, so each card's heart shows
 * the right state. One request for the whole page, never one per card. The
 * likes are a nicety: if this fails, the cards still show, just unmarked.
 */
async function withViewerLikes(prompts: FeedPrompt[]): Promise<FeedPrompt[]> {
  if (prompts.length === 0) return prompts;
  const { data: sessionData } = await supabase.auth.getSession();
  const viewerId = sessionData.session?.user.id;
  if (!viewerId) return prompts;

  const { data, error } = await supabase
    .from('likes')
    .select('prompt_id')
    .eq('user_id', viewerId)
    .in('prompt_id', prompts.map((prompt) => prompt.id));

  if (error) return prompts;
  const liked = new Set(data.map((row) => row.prompt_id));
  return prompts.map((prompt) => ({ ...prompt, likedByViewer: liked.has(prompt.id) }));
}

/**
 * `following` is newest first from the people the viewer follows. Trending is
 * not here: it needs like counts from another table, so it cannot be ordered
 * in one query and still paginate correctly, and that needs a decision.
 */
export type FeedSort = 'newest' | 'most_copied' | 'following';

/**
 * One page of the feed.
 *
 * Web fetches 100 rows and renders 50 with no way past it, so nobody can reach
 * the 51st prompt. This pages properly with .range().
 *
 * Creators the viewer has blocked are left out, here and in search and "More
 * like this", in the query itself so every page still comes back full.
 *
 * Tags match like web: a prompt shows if it has any of the selected tags, not
 * all of them. Web filters in the browser; this filters in the database, so it
 * reaches every prompt and not just the newest 100.
 *
 * Web has no Following feed yet (web #83). Here it reads the follow list, then
 * the prompts by those creators. The list is read again for every page, so a
 * follow made while scrolling shows up on the next page, and it is one small
 * query.
 */
export async function getFeedPage(
  page: number,
  { sort, tags, viewerId }: { sort: FeedSort; tags: readonly string[]; viewerId?: string }
): Promise<FeedPrompt[]> {
  const from = page * FEED_PAGE_SIZE;

  let query = supabase.from('prompts').select(FEED_COLUMNS);

  if (sort === 'following') {
    if (!viewerId) return [];
    const { data: follows, error } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', viewerId);
    if (error) throw error;
    if (follows.length === 0) return [];
    query = query.in('user_id', follows.map((row) => row.following_id));
  }

  if (tags.length > 0) query = query.overlaps('tags', [...tags]);

  const blocked = hiddenCreators();
  if (blocked) query = query.not('user_id', 'in', blocked);

  // created_at breaks ties on copy_count, so pages do not shuffle between loads.
  if (sort === 'most_copied') query = query.order('copy_count', { ascending: false });
  query = query.order('created_at', { ascending: false });

  const { data, error } = await query.range(from, from + FEED_PAGE_SIZE - 1);

  if (error) throw error;
  return withViewerLikes((data as unknown as PromptRow[]).map(toFeedPrompt));
}

/** One page of a creator's prompts, newest first, for their profile. */
export async function getCreatorPromptsPage(userId: string, page: number): Promise<FeedPrompt[]> {
  const from = page * FEED_PAGE_SIZE;
  const { data, error } = await supabase
    .from('prompts')
    .select(FEED_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(from, from + FEED_PAGE_SIZE - 1);

  if (error) throw error;
  return withViewerLikes((data as unknown as PromptRow[]).map(toFeedPrompt));
}

export type LibraryKind = 'saved' | 'liked';

/**
 * One page of the viewer's saved or liked prompts, most recently saved or
 * liked first. Saves are private, so the database only ever returns the
 * viewer's own. A prompt deleted since comes back as null and is dropped.
 */
export async function getLibraryPage(kind: LibraryKind, userId: string, page: number): Promise<FeedPrompt[]> {
  const from = page * FEED_PAGE_SIZE;
  const { data, error } = await supabase
    .from(kind === 'saved' ? 'saves' : 'likes')
    .select(`prompt:prompts(${FEED_COLUMNS})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(from, from + FEED_PAGE_SIZE - 1);

  if (error) throw error;
  return withViewerLikes(
    (data as unknown as { prompt: PromptRow | null }[]).flatMap((row) =>
      row.prompt ? [toFeedPrompt(row.prompt)] : []
    )
  );
}

/**
 * How many prompts the viewer has saved or liked, for the Library switch.
 * Only counts rows, no prompts come back. Deleting a prompt deletes its saves
 * and likes too, so this matches what the list shows.
 */
export async function getLibraryCount(kind: LibraryKind, userId: string): Promise<number> {
  const { count, error } = await supabase
    .from(kind === 'saved' ? 'saves' : 'likes')
    .select('prompt_id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return count ?? 0;
}

/** Postgres' answer to an id that is not a valid uuid, as in a mistyped link. */
export const INVALID_ID = '22P02';

/**
 * One prompt, for the prompt page. Null when it does not exist or was deleted,
 * so the page can say so instead of showing a generic error.
 */
export async function getPrompt(id: string): Promise<FeedPrompt | null> {
  const { data, error } = await supabase
    .from('prompts')
    .select(FEED_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  // A link whose id is not a uuid at all can never match a prompt, so it is
  // "not found" straight away rather than an error worth retrying, as on web.
  if (error?.code === INVALID_ID) return null;
  if (error) throw error;
  return data ? toFeedPrompt(data as unknown as PromptRow) : null;
}

/**
 * The prompt text, fetched only when a signed in user taps Copy, same as web's
 * getPromptText. Signed out, the database refuses the column with 42501, which
 * is why Copy asks for sign in first.
 */
export async function getPromptText(id: string): Promise<string> {
  const { data, error } = await supabase.from('prompts').select('prompt').eq('id', id).single();

  if (error) throw error;
  if (!data.prompt) throw new Error('This prompt has no text.');
  return data.prompt;
}

/**
 * The counters. The database throttles both (copies once per user per prompt
 * per 24 hours, views once per 30 minutes) and ignores signed out copies, so a
 * failed or repeated call does no harm and is not worth surfacing.
 */
export function recordCopy(id: string) {
  supabase
    .rpc('increment_copy_count', { prompt_id: id })
    .then(({ error }) => error && console.warn('Copy count failed', error.message));
}

export function recordView(id: string) {
  supabase
    .rpc('increment_view_count', { prompt_id: id })
    .then(({ error }) => error && console.warn('View count failed', error.message));
}

export const DAILY_UPLOAD_LIMIT = 3;

/**
 * How many prompts the user can still post today. Verified accounts have no
 * limit. The rest get 3 per UTC day, counted from prompt_uploads, which the
 * database writes and which deleting a prompt does not undo. The trigger is
 * what enforces it; this only lets the screen say so before they try.
 */
export async function getUploadsLeft(userId: string, verified: boolean): Promise<number> {
  if (verified) return Infinity;

  const now = new Date();
  const midnightUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const { count, error } = await supabase
    .from('prompt_uploads')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', midnightUtc.toISOString());

  if (error) throw error;
  return Math.max(0, DAILY_UPLOAD_LIMIT - (count ?? 0));
}

export type PromptDraft = {
  title: string;
  prompt: string;
  aiTool: string;
  tags: string[];
  imageUrl: string;
};

/** Thrown for the 4th post of the day, so the screen can say exactly that. */
export class DailyLimitError extends Error {
  constructor() {
    super("You've hit today's limit of 3 prompts. It resets at midnight UTC.");
  }
}

function postError(error: { code?: string; message?: string }) {
  if (error.code === 'P0001' && error.message?.startsWith('Daily prompt upload limit')) {
    return new DailyLimitError();
  }
  return error;
}

/**
 * user_id is passed explicitly, the insert policy checks it is the signed in
 * user. created_at, updated_at and the counters are the database's to set.
 */
export async function createPrompt(userId: string, draft: PromptDraft): Promise<string> {
  const { data, error } = await supabase
    .from('prompts')
    .insert({
      user_id: userId,
      title: draft.title,
      prompt: draft.prompt,
      ai_tool: draft.aiTool,
      tags: draft.tags,
      image_url: draft.imageUrl,
    })
    .select('id')
    .single();

  if (error) throw postError(error);
  return data.id;
}

/** Too many edits today. The database allows 20 changes a day per person. */
export class EditLimitError extends Error {
  constructor() {
    super("You've edited your prompts 20 times today. You can edit again tomorrow.");
  }
}

export async function updatePrompt(id: string, draft: PromptDraft) {
  const { error, count } = await supabase
    .from('prompts')
    .update(
      {
        title: draft.title,
        prompt: draft.prompt,
        ai_tool: draft.aiTool,
        tags: draft.tags,
        image_url: draft.imageUrl,
      },
      { count: 'exact' }
    )
    .eq('id', id);

  if (error?.code === 'P0001' && error.message?.startsWith('Daily edit limit')) throw new EditLimitError();
  if (error) throw error;
  // A policy that blocks an update, or a prompt deleted meanwhile, changes
  // nothing and reports no error. Thrown, so the new image is cleaned up.
  if (count === 0) throw new Error('This prompt could not be saved.');
}

/** Deletes the row. The caller removes the image once this has succeeded. */
export async function deletePrompt(id: string) {
  const { error, count } = await supabase.from('prompts').delete({ count: 'exact' }).eq('id', id);
  if (error) throw error;
  // A policy that blocks a delete removes nothing and reports no error.
  if (count === 0) throw new Error('This prompt could not be deleted.');
}

/** Everything the edit form needs, including the text, which only the owner can read. */
export async function getPromptDraft(id: string): Promise<PromptDraft & { userId: string }> {
  const { data, error } = await supabase
    .from('prompts')
    .select('user_id, title, prompt, ai_tool, tags, image_url')
    .eq('id', id)
    .single();

  if (error) throw error;
  return {
    userId: data.user_id,
    title: data.title,
    prompt: data.prompt ?? '',
    aiTool: data.ai_tool,
    tags: data.tags ?? [],
    imageUrl: data.image_url,
  };
}

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam', description: 'Repetitive, low-quality, or unsolicited content' },
  { value: 'misleading', label: 'Misleading', description: 'False, deceptive, or inaccurate information' },
  { value: 'inappropriate', label: 'Inappropriate', description: 'Offensive, harmful, or violates community guidelines' },
  { value: 'impersonation', label: 'Shows a real person', description: 'Uses my image or someone else\'s without consent, or pretends to be them' },
  { value: 'copyright', label: 'Copyright', description: 'Reproduces copyrighted work without permission' },
  { value: 'other', label: 'Other', description: 'Something else not listed above' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

/** 'already' when this user has reported this prompt before, which is fine. */
export async function reportPrompt(
  userId: string,
  promptId: string,
  reason: ReportReason,
  details: string
): Promise<'reported' | 'already'> {
  const { error } = await supabase.from('prompt_reports').insert({
    user_id: userId,
    prompt_id: promptId,
    reason,
    details: details.trim() || null,
  });

  if (error?.code === '23505') return 'already';
  if (error) throw error;
  return 'reported';
}

/**
 * Search, server side, so it reaches every prompt and not only the newest 100
 * like web used to (web #82). Uses the full-text index over titles and tags
 * (web #102), the same way web's searchPrompts does: every word must match the
 * start of a word, so "cyber" finds "cyberpunk" and "portraits" finds
 * "portrait". Not the prompt text: signed out, the database refuses it.
 *
 * Tags narrow the results the same way as on the feed: any of them. A tool,
 * picked on Explore, narrows to prompts made for it.
 */
export async function searchPrompts(
  query: string,
  tags: readonly string[],
  page: number,
  tool?: string
): Promise<FeedPrompt[]> {
  const from = page * FEED_PAGE_SIZE;

  // Letters and digits only: to_tsquery treats & | ! : ( ) as syntax and
  // throws on stray ones.
  const terms = query
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
    .map((word) => `${word}:*`);

  // Something was typed but nothing searchable is left, e.g. only punctuation.
  if (query.trim() && terms.length === 0) return [];

  let request = supabase.from('prompts').select(FEED_COLUMNS);
  if (terms.length > 0) request = request.textSearch('fts', terms.join(' & '), { config: 'english' });
  if (tags.length > 0) request = request.overlaps('tags', [...tags]);
  if (tool) request = request.eq('ai_tool', tool);

  const blocked = hiddenCreators();
  if (blocked) request = request.not('user_id', 'in', blocked);

  const { data, error } = await request
    .order('created_at', { ascending: false })
    .range(from, from + FEED_PAGE_SIZE - 1);

  if (error) throw error;
  return withViewerLikes((data as unknown as PromptRow[]).map(toFeedPrompt));
}

/** How many recent prompts Explore works from. The whole catalogue, for now. */
const EXPLORE_POOL = 200;

/**
 * Everything Explore shows, from one request: the newest prompts as full
 * cards. Trending, the style covers, the tools and the daily mix are all
 * worked out from these on the phone (lib/explore), so no new database
 * function is needed.
 */
export async function getExplorePool(): Promise<FeedPrompt[]> {
  let request = supabase.from('prompts').select(FEED_COLUMNS);
  const blocked = hiddenCreators();
  if (blocked) request = request.not('user_id', 'in', blocked);

  const { data, error } = await request.order('created_at', { ascending: false }).limit(EXPLORE_POOL);
  if (error) throw error;
  return withViewerLikes((data as unknown as PromptRow[]).map(toFeedPrompt));
}

/** How many suggestions to show, and how many recent prompts to choose from, as on web. */
const RELATED_COUNT = 6;
const RELATED_CANDIDATES = 200;

/**
 * "More like this" under a prompt, ranked like web's (web #162): each shared
 * tag counts by how rare it is, so the suggestions are the closest matches,
 * not the most popular prompts that happen to share "photoshoot".
 *
 * Two light requests: ids and tags of the newest prompts to rank, then the
 * full cards for only the winners.
 */
export async function getRelatedPrompts(prompt: Pick<FeedPrompt, 'id' | 'tags'>): Promise<FeedPrompt[]> {
  if (prompt.tags.length === 0) return [];

  let candidates = supabase.from('prompts').select('id, tags, created_at');
  const blocked = hiddenCreators();
  if (blocked) candidates = candidates.not('user_id', 'in', blocked);

  const { data: pool, error: poolError } = await candidates
    .order('created_at', { ascending: false })
    .limit(RELATED_CANDIDATES);
  if (poolError) throw poolError;

  const winners = rankRelatedPrompts(
    prompt,
    pool.map((row) => ({ id: row.id, tags: row.tags ?? [], createdAt: row.created_at })),
    RELATED_COUNT
  );
  if (winners.length === 0) return [];

  const { data, error } = await supabase
    .from('prompts')
    .select(FEED_COLUMNS)
    .in(
      'id',
      winners.map((winner) => winner.id)
    );
  if (error) throw error;

  // Back into ranked order; the second request returns them in any order.
  const byId = new Map((data as unknown as PromptRow[]).map((row) => [row.id, toFeedPrompt(row)]));
  return withViewerLikes(winners.flatMap((winner) => byId.get(winner.id) ?? []));
}
