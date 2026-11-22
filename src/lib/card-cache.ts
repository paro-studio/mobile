/**
 * The lists of prompt cards held in the query cache, and a way to keep a
 * card's numbers in step with its prompt page.
 */

import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { FeedPrompt } from '@/services/prompts';

/** Every cached list of cards a prompt can appear in. */
export const CARD_LISTS = [['prompts', 'feed'], ['creator-prompts'], ['library'], ['search']];

/**
 * Whether cached data is a paged list. Other things share these keys, like
 * the Library's counts under ['library', 'saved', 'count'], and must be left
 * alone.
 */
const isPaged = (data: unknown): data is InfiniteData<FeedPrompt[]> =>
  typeof data === 'object' && data !== null && Array.isArray((data as InfiniteData<FeedPrompt[]>).pages);

/** Lists kept whole rather than in pages: "More like this" and Explore. */
const PLAIN_LISTS = [['related'], ['explore']];

/** Whatever a list already loaded for this prompt, from any of the lists. */
export function findCard(queryClient: QueryClient, id: string): FeedPrompt | undefined {
  for (const queryKey of CARD_LISTS) {
    for (const [, data] of queryClient.getQueriesData<InfiniteData<FeedPrompt[]>>({ queryKey })) {
      if (!isPaged(data)) continue;
      const match = data.pages.flat().find((prompt) => prompt.id === id);
      if (match) return match;
    }
  }
  for (const queryKey of PLAIN_LISTS) {
    for (const [, list] of queryClient.getQueriesData<FeedPrompt[]>({ queryKey })) {
      if (!Array.isArray(list)) continue;
      const match = list.find((prompt) => prompt.id === id);
      if (match) return match;
    }
  }
  return undefined;
}

type CardChanges = Partial<
  Pick<FeedPrompt, 'likeCount' | 'ratingCount' | 'ratingAverage' | 'likedByViewer'>
>;

/**
 * Copies a prompt's like state and numbers onto its cards and its prompt page
 * data. Without this, liking on the prompt page and going back showed the old
 * heart and count on the card until the list next refreshed.
 */
export function patchCards(queryClient: QueryClient, id: string, changes: CardChanges) {
  const keys = Object.keys(changes) as (keyof CardChanges)[];
  const patch = (prompt: FeedPrompt) =>
    prompt.id === id && keys.some((key) => prompt[key] !== changes[key])
      ? { ...prompt, ...changes }
      : prompt;

  for (const queryKey of CARD_LISTS) {
    queryClient.setQueriesData<InfiniteData<FeedPrompt[]>>({ queryKey }, (data) =>
      isPaged(data) ? { ...data, pages: data.pages.map((page) => page.map(patch)) } : data
    );
  }
  for (const queryKey of PLAIN_LISTS) {
    queryClient.setQueriesData<FeedPrompt[]>({ queryKey }, (list) => (Array.isArray(list) ? list.map(patch) : list));
  }
  queryClient.setQueryData<FeedPrompt | null>(['prompt', id], (prompt) => prompt && patch(prompt));
}
