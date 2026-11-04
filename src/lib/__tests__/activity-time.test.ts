import { describe, expect, it } from '@jest/globals';

import { ago, groupByAge } from '@/lib/activity-time';

describe('ago', () => {
  const now = Date.parse('2026-11-04T12:00:00Z');
  const before = (ms: number) => new Date(now - ms).toISOString();

  it.each([
    [30 * 1000, 'now'],
    [5 * 60 * 1000, '5m'],
    [3 * 60 * 60 * 1000, '3h'],
    [2 * 24 * 60 * 60 * 1000, '2d'],
    [15 * 24 * 60 * 60 * 1000, '2w'],
    [400 * 24 * 60 * 60 * 1000, '1y'],
  ])('%i ms ago reads %s', (ms, label) => {
    expect(ago(before(ms), now)).toBe(label);
  });

  it('never goes negative for a time slightly in the future', () => {
    expect(ago(new Date(now + 5000).toISOString(), now)).toBe('now');
  });
});

describe('groupByAge', () => {
  // Noon local time, so "today" and "earlier" do not depend on the time zone.
  const now = new Date(2026, 10, 4, 12, 0, 0).getTime();
  const at = (daysAgo: number) => ({ at: new Date(now - daysAgo * 24 * 60 * 60 * 1000).toISOString() });

  it('sorts rows into Today, This week and Earlier, dropping empty groups', () => {
    const groups = groupByAge([at(0), at(2), at(30)], now);
    expect(groups.map((g) => [g.title, g.data.length])).toEqual([
      ['Today', 1],
      ['This week', 1],
      ['Earlier', 1],
    ]);
    expect(groupByAge([at(30)], now).map((g) => g.title)).toEqual(['Earlier']);
  });
});
