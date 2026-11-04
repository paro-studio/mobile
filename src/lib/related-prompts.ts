type Rankable = { id: string; tags: string[]; createdAt: string };

/**
 * Picks the prompts closest to the one being viewed, the same way web's
 * rankRelatedPrompts does (web #162).
 *
 * Each shared tag scores by how rare it is among the candidates, so sharing
 * "vintage" counts for more than sharing "photoshoot", which most prompts
 * have. Counting shared tags alone gave most prompts the same few
 * suggestions. Ties go to the newest.
 */
export function rankRelatedPrompts<T extends Rankable>(
  current: { id: string; tags: string[] },
  candidates: T[],
  limit: number
): T[] {
  const tagCounts = new Map<string, number>();
  for (const { tags } of candidates) {
    for (const tag of tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }

  const currentTags = new Set(current.tags);
  const score = ({ tags }: T) =>
    tags
      .filter((tag) => currentTags.has(tag))
      .reduce((total, tag) => total + Math.log(1 + candidates.length / tagCounts.get(tag)!), 0);

  return candidates
    .filter((prompt) => prompt.id !== current.id)
    .map((prompt) => ({ prompt, score: score(prompt), time: Date.parse(prompt.createdAt) || 0 }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.time - a.time)
    .slice(0, limit)
    .map(({ prompt }) => prompt);
}
