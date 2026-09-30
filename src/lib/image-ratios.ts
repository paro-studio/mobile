/**
 * The width to height ratio of each prompt's image, remembered for the session
 * once it has loaded.
 *
 * `prompts` stores no image size, so a card only learns its height when the
 * image arrives. Without this, every card that scrolled back into view started
 * at a guess and then jumped, and the masonry reflowed around it.
 */

const ratios = new Map<string, number>();

/** Used until an image's real shape is known: a little taller than square. */
export const DEFAULT_RATIO = 0.8;

/** Very tall or very wide images are cropped to this range so one cannot stretch the grid. */
const MIN_RATIO = 0.56;
const MAX_RATIO = 1.8;

export const knownRatio = (promptId: string) => ratios.get(promptId);

/** Stores and returns the ratio, kept within the range cards use. */
export function rememberRatio(promptId: string, width: number, height: number) {
  const ratio = Math.min(Math.max(width / height, MIN_RATIO), MAX_RATIO);
  ratios.set(promptId, ratio);
  return ratio;
}
