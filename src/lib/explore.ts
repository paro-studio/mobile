/**
 * What the Explore page shows before anything is typed, worked out from one
 * pool of recent prompts. Kept apart from the screen so it can be tested.
 *
 * Explore is meant to feel unlike the Feed: the Feed is newest or most copied,
 * in order; this is what is catching on now, the tools, the styles, and a mix
 * that is different every day.
 */

type Explorable = {
  id: string;
  imageUrl: string;
  aiTool: string;
  tags: string[];
  createdAt: string;
  copyCount: number;
  likeCount: number;
  ratingCount: number;
  ratingAverage: number | null;
};

const DAY = 24 * 60 * 60 * 1000;

/** Copies say a prompt is being used, so they count double a like. */
const activity = (prompt: Explorable) => prompt.copyCount * 2 + prompt.likeCount;

/**
 * Trending now: activity, discounted by age, the way Hacker News ranks
 * stories. A new prompt with a few copies beats an old one with many, so the
 * row moves. With no activity yet, the newest come first.
 */
export function trending<T extends Explorable>(prompts: T[], now: number, limit: number): T[] {
  const score = (prompt: T) => {
    const days = Math.max(0, (now - Date.parse(prompt.createdAt)) / DAY);
    return (activity(prompt) + 1) / Math.pow(days + 2, 1.5);
  };
  return [...prompts].sort((a, b) => score(b) - score(a)).slice(0, limit);
}

/**
 * A cover picture for each style tag: its most used prompt, never the same
 * picture twice, so the tiles look different. Tags with no prompts are left
 * out rather than shown empty.
 */
export function styleCovers<T extends Explorable>(prompts: T[], tags: readonly string[]) {
  const ranked = [...prompts].sort(
    (a, b) => activity(b) - activity(a) || Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
  const used = new Set<string>();
  const covers: { tag: string; imageUrl: string }[] = [];
  for (const tag of tags) {
    const withTag = ranked.filter((prompt) => prompt.tags.includes(tag));
    const cover = withTag.find((prompt) => !used.has(prompt.id)) ?? withTag[0];
    if (!cover) continue;
    used.add(cover.id);
    covers.push({ tag, imageUrl: cover.imageUrl });
  }
  return covers;
}

/** The listed tools that have prompts, most prompts first. Custom tools are left out. */
export function toolsInUse(prompts: Explorable[], tools: readonly string[]) {
  const counts = new Map<string, number>();
  for (const { aiTool } of prompts) {
    if (tools.includes(aiTool)) counts.set(aiTool, (counts.get(aiTool) ?? 0) + 1);
  }
  return [...counts]
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count || tools.indexOf(a.tool) - tools.indexOf(b.tool));
}

/** A number from 0 to 1 that depends only on the text, the same every time. */
function seeded(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) + 0.5) / 4294967296;
}

/**
 * The Explore grid: every prompt, shuffled, but the same shuffle all day and
 * a new one tomorrow. Better prompts tend to land higher (copies, likes,
 * rating and newness give weight) without fixing the order, so it never
 * reads like the Feed. A weighted shuffle: each prompt draws a random
 * number, raised to one over its weight.
 */
export function dailyMix<T extends Explorable>(prompts: T[], day: string, now: number): T[] {
  const weight = (prompt: T) => {
    const days = Math.max(0, (now - Date.parse(prompt.createdAt)) / DAY);
    const rating = prompt.ratingAverage === null ? 0 : (prompt.ratingAverage - 2.5) * Math.min(prompt.ratingCount, 5);
    const newness = 3 / (1 + days / 7);
    return Math.max(0.5, 1 + Math.log1p(activity(prompt)) + newness + rating * 0.3);
  };
  return prompts
    .map((prompt) => ({ prompt, key: Math.pow(seeded(`${day}:${prompt.id}`), 1 / weight(prompt)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ prompt }) => prompt);
}

/** The phone's own date, "2026-11-22", so the mix changes at local midnight. */
export function today(now: number) {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
