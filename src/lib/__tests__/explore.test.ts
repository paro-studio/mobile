import { describe, expect, it } from '@jest/globals';

import { dailyMix, styleCovers, today, toolsInUse, trending } from '@/lib/explore';

const now = Date.parse('2026-11-22T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

const prompt = (id: string, overrides: Partial<Parameters<typeof trending>[0][number]> = {}) => ({
  id,
  imageUrl: `https://example.com/${id}.jpg`,
  aiTool: 'NANO BANANA (Gemini)',
  tags: [] as string[],
  createdAt: new Date(now - DAY).toISOString(),
  copyCount: 0,
  likeCount: 0,
  ratingCount: 0,
  ratingAverage: null as number | null,
  ...overrides,
});

describe('trending', () => {
  it('puts a new prompt with some copies above an old one with more', () => {
    const fresh = prompt('fresh', { copyCount: 5, createdAt: new Date(now - DAY).toISOString() });
    const old = prompt('old', { copyCount: 20, createdAt: new Date(now - 60 * DAY).toISOString() });
    expect(trending([old, fresh], now, 2).map((p) => p.id)).toEqual(['fresh', 'old']);
  });

  it('falls back to newest when nothing has activity', () => {
    const a = prompt('a', { createdAt: new Date(now - 3 * DAY).toISOString() });
    const b = prompt('b', { createdAt: new Date(now - DAY).toISOString() });
    expect(trending([a, b], now, 2).map((p) => p.id)).toEqual(['b', 'a']);
  });

  it('keeps to the limit', () => {
    expect(trending([prompt('a'), prompt('b'), prompt('c')], now, 2)).toHaveLength(2);
  });
});

describe('styleCovers', () => {
  it('uses the most used prompt per tag, without repeating a picture', () => {
    const popular = prompt('popular', { tags: ['portrait', 'cinematic'], copyCount: 9 });
    const other = prompt('other', { tags: ['cinematic'], copyCount: 1 });
    expect(styleCovers([other, popular], ['portrait', 'cinematic'])).toEqual([
      { tag: 'portrait', imageUrl: popular.imageUrl },
      { tag: 'cinematic', imageUrl: other.imageUrl },
    ]);
  });

  it('repeats a picture only when a tag has no other', () => {
    const only = prompt('only', { tags: ['portrait', 'cinematic'] });
    expect(styleCovers([only], ['portrait', 'cinematic']).map((c) => c.imageUrl)).toEqual([
      only.imageUrl,
      only.imageUrl,
    ]);
  });

  it('leaves out tags with no prompts', () => {
    expect(styleCovers([prompt('a', { tags: ['portrait'] })], ['portrait', 'vintage'])).toHaveLength(1);
  });
});

describe('toolsInUse', () => {
  it('counts listed tools, most first, and skips custom ones', () => {
    const prompts = [
      prompt('a', { aiTool: 'DALL-E 3 (ChatGPT)' }),
      prompt('b', { aiTool: 'DALL-E 3 (ChatGPT)' }),
      prompt('c', { aiTool: 'NANO BANANA (Gemini)' }),
      prompt('d', { aiTool: 'My own tool' }),
    ];
    expect(toolsInUse(prompts, ['NANO BANANA (Gemini)', 'DALL-E 3 (ChatGPT)'])).toEqual([
      { tool: 'DALL-E 3 (ChatGPT)', count: 2 },
      { tool: 'NANO BANANA (Gemini)', count: 1 },
    ]);
  });
});

describe('dailyMix', () => {
  const pool = Array.from({ length: 30 }, (_, index) => prompt(`p${index}`));

  it('keeps every prompt', () => {
    expect(dailyMix(pool, '2026-11-22', now)).toHaveLength(30);
  });

  it('is the same all day', () => {
    expect(dailyMix(pool, '2026-11-22', now)).toEqual(dailyMix(pool, '2026-11-22', now));
  });

  it('changes the next day', () => {
    const ids = (day: string) => dailyMix(pool, day, now).map((p) => p.id).join();
    expect(ids('2026-11-22')).not.toEqual(ids('2026-11-23'));
  });
});

describe('today', () => {
  it('is the local date', () => {
    expect(today(new Date(2026, 10, 2, 23, 30).getTime())).toBe('2026-11-02');
  });
});
