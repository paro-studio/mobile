import { describe, expect, it } from '@jest/globals';

import { ago, groupByAge, postedAt } from '@/lib/activity-time';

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

describe('postedAt', () => {
  // Local times, so the calendar dates do not depend on the time zone.
  const now = new Date(2026, 10, 22, 12, 0, 0).getTime();
  const DAY = 24 * 60 * 60 * 1000;
  const before = (ms: number) => new Date(now - ms).toISOString();

  it.each([
    [10 * 1000, 'now', 'Posted just now'],
    [60 * 1000, '1m', 'Posted 1 minute ago'],
    [5 * 60 * 60 * 1000, '5h', 'Posted 5 hours ago'],
    [2 * DAY, '2d', 'Posted 2 days ago'],
    [7 * DAY, '1w', 'Posted 1 week ago'],
    [28 * DAY - 1000, '3w', 'Posted 3 weeks ago'],
  ])('%i ms ago is relative: %s', (ms, short, spoken) => {
    expect(postedAt(before(ms), now)).toEqual({ short, spoken });
  });

  it('switches to the date at four weeks', () => {
    expect(postedAt(before(28 * DAY), now)).toEqual({ short: '25 Oct', spoken: 'Posted on 25 October' });
  });

  it('adds the year for an earlier year', () => {
    expect(postedAt(new Date(2025, 9, 12, 9, 0, 0).toISOString(), now)).toEqual({
      short: '12 Oct 2025',
      spoken: 'Posted on 12 October 2025',
    });
  });

  it('leaves the year off earlier this year', () => {
    expect(postedAt(new Date(2026, 0, 3, 9, 0, 0).toISOString(), now).short).toBe('3 Jan');
  });
});
