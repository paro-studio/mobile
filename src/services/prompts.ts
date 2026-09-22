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

import { PROMPT_COLUMNS, supabase } from '@/lib/supabase';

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
};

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
  };
}

export const FEED_PAGE_SIZE = 20;

/**
 * One page of the feed, newest first.
 *
 * Web fetches 100 rows and renders 50 with no way past it, so nobody can reach
 * the 51st prompt. This pages properly with .range(), which the
 * prompts_created_at_idx index already covers.
 *
 * Only Newest is here for now. Most copied is the same query ordered by
 * copy_count. Trending needs like counts from another table, so it cannot be
 * ordered in one query and still paginate correctly; that needs a decision.
 */
export async function getFeedPage(page: number): Promise<FeedPrompt[]> {
  const from = page * FEED_PAGE_SIZE;

  const { data, error } = await supabase
    .from('prompts')
    .select(PROMPT_COLUMNS)
    .order('created_at', { ascending: false })
    .range(from, from + FEED_PAGE_SIZE - 1);

  if (error) throw error;
  return (data as PromptRow[]).map(toFeedPrompt);
}
