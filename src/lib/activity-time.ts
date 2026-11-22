const DAY = 24 * 60 * 60 * 1000;

/**
 * Splits rows, newest first, into Today, This week and Earlier, by the
 * phone's own calendar day. Empty groups are left out. `now` is only there
 * so tests can fix the day.
 */
export function groupByAge<T extends { at: string }>(items: T[], now = Date.now()) {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const groups = [
    { title: 'Today', data: [] as T[] },
    { title: 'This week', data: [] as T[] },
    { title: 'Earlier', data: [] as T[] },
  ];
  for (const item of items) {
    const at = Date.parse(item.at);
    groups[at >= startOfToday ? 0 : at >= startOfToday - 6 * DAY ? 1 : 2].data.push(item);
  }
  return groups.filter((group) => group.data.length > 0);
}

/** "now", "5m", "3h", "2d", "4w", "1y": the short form Instagram and X use. */
export function ago(at: string, now: number) {
  const seconds = Math.max(0, (now - Date.parse(at)) / 1000);
  if (seconds < 60) return 'now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < DAY / 1000) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < (7 * DAY) / 1000) return `${Math.floor(seconds / (DAY / 1000))}d`;
  if (seconds < (365 * DAY) / 1000) return `${Math.floor(seconds / ((7 * DAY) / 1000))}w`;
  return `${Math.floor(seconds / ((365 * DAY) / 1000))}y`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_SPOKEN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * When a prompt was posted: `ago` for the first four weeks ("2d", "3w"),
 * then the calendar date ("12 Oct", or "12 Oct 2025" from an earlier year),
 * since "40w" is hard to picture. `spoken` is the same for screen readers.
 * Takes `created_at`: `updated_at` moves with every like and rating.
 */
export function postedAt(at: string, now: number) {
  const seconds = Math.max(0, (now - Date.parse(at)) / 1000);

  if (seconds < (28 * DAY) / 1000) {
    const short = ago(at, now);
    if (short === 'now') return { short, spoken: 'Posted just now' };
    const count = Number.parseInt(short, 10);
    const unit = { m: 'minute', h: 'hour', d: 'day', w: 'week' }[short.slice(-1)];
    return { short, spoken: `Posted ${count} ${unit}${count === 1 ? '' : 's'} ago` };
  }

  // The phone's own calendar, as with groupByAge.
  const date = new Date(at);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  const year = sameYear ? '' : ` ${date.getFullYear()}`;
  return {
    short: `${date.getDate()} ${MONTHS[date.getMonth()]}${year}`,
    spoken: `Posted on ${date.getDate()} ${MONTHS_SPOKEN[date.getMonth()]}${year}`,
  };
}
