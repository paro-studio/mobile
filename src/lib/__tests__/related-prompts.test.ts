import { describe, expect, it } from '@jest/globals';

import { rankRelatedPrompts } from '@/lib/related-prompts';

const prompt = (id: string, tags: string[], createdAt = '2026-10-01T00:00:00Z') => ({ id, tags, createdAt });

describe('rankRelatedPrompts', () => {
  // "photoshoot" is on nearly everything; "vintage" and "stamp" are rare.
  const pool = [
    prompt('current', ['photoshoot', 'vintage', 'stamp']),
    prompt('common-1', ['photoshoot', 'solo']),
    prompt('common-2', ['photoshoot', 'solo']),
    prompt('common-3', ['photoshoot']),
    prompt('rare', ['vintage', 'poster']),
    prompt('unrelated', ['fantasy']),
  ];

  it('ranks a rare shared tag above a common one', () => {
    const ranked = rankRelatedPrompts(pool[0], pool, 6).map((p) => p.id);
    expect(ranked[0]).toBe('rare');
  });

  it('leaves out the prompt itself and prompts sharing nothing', () => {
    const ranked = rankRelatedPrompts(pool[0], pool, 6).map((p) => p.id);
    expect(ranked).not.toContain('current');
    expect(ranked).not.toContain('unrelated');
  });

  it('breaks ties with the newest first', () => {
    const tied = [
      prompt('current', ['cinematic']),
      prompt('older', ['cinematic'], '2026-09-01T00:00:00Z'),
      prompt('newer', ['cinematic'], '2026-10-15T00:00:00Z'),
    ];
    expect(rankRelatedPrompts(tied[0], tied, 6).map((p) => p.id)).toEqual(['newer', 'older']);
  });

  it('stops at the limit', () => {
    expect(rankRelatedPrompts(pool[0], pool, 2)).toHaveLength(2);
  });
});
