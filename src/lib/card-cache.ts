/**
 * The lists of prompt cards held in the query cache, and a way to keep a
 * card's numbers in step with its prompt page.
 */

import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { FeedPrompt } from '@/services/prompts';

/** Every cached list of cards a prompt can appear in. */
export const CARD_LISTS = [['prompts', 'feed'], ['creator-prompts'], ['library'], ['search']];

/** Whatever a list already loaded for this prompt, from any of the lists. */
export function findCard(queryClient: QueryClient, id: string): FeedPrompt | undefined {
  for (const queryKey of CARD_LISTS) {
    for (const [, data] of queryClient.getQueriesData<InfiniteData<FeedPrompt[]>>({ queryKey })) {
      const match = data?.pages.flat().find((prompt) => prompt.id === id);
      if (match) return match;
    }
  }
  return undefined;
}

type Counts = Pick<FeedPrompt, 'likeCount' | 'ratingCount' | 'ratingAverage'>;

/**
 * Copies a prompt's like and rating numbers onto its cards and its prompt
 * page data. Without this, liking on the prompt page and going back showed
 * the old count on the card until the list next refreshed.
 */
export function patchCards(queryClient: QueryClient, id: string, counts: Counts) {
  const patch = (prompt: FeedPrompt) =>
    prompt.id === id &&
    (prompt.likeCount !== counts.likeCount ||
      prompt.ratingCount !== counts.ratingCount ||
      prompt.ratingAverage !== counts.ratingAverage)
      ? { ...prompt, ...counts }
      : prompt;

  for (const queryKey of CARD_LISTS) {
    queryClient.setQueriesData<InfiniteData<FeedPrompt[]>>({ queryKey }, (data) =>
      data && { ...data, pages: data.pages.map((page) => page.map(patch)) }
    );
  }
  queryClient.setQueryData<FeedPrompt | null>(['prompt', id], (prompt) => prompt && patch(prompt));
}
