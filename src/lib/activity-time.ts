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
