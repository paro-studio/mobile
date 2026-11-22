import { describe, expect, it } from '@jest/globals';
import { QueryClient } from '@tanstack/react-query';

import { findCard, patchCards } from '@/lib/card-cache';
import type { FeedPrompt } from '@/services/prompts';

const card = { id: 'p1', likeCount: 1, likedByViewer: false } as FeedPrompt;

describe('card cache', () => {
  it('updates lists and leaves counts stored under the same keys alone', () => {
    // No clean-up timers, so the test run can exit.
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    client.setQueryData(['library', 'saved', 'user'], { pages: [[card]], pageParams: [0] });
    client.setQueryData(['library', 'saved', 'count', 'user'], 37);
    client.setQueryData(['explore'], [card]);

    expect(() => patchCards(client, 'p1', { likeCount: 2, likedByViewer: true })).not.toThrow();

    expect(client.getQueryData(['library', 'saved', 'count', 'user'])).toBe(37);
    expect(findCard(client, 'p1')?.likeCount).toBe(2);
    expect(client.getQueryData<FeedPrompt[]>(['explore'])?.[0].likedByViewer).toBe(true);
  });
});
