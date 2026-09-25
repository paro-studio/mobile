/**
 * The AI tool names stored in prompts.ai_tool, from web's src/lib/aiTools.ts.
 * Stored as written, so a different spelling silently becomes a "custom" tool.
 *
 * The featured one is pinned at the top of the picker. "Other" opens a text box,
 * and whatever the user types there is stored instead.
 */
export const FEATURED_AI_TOOL = 'NANO BANANA (Gemini)';

export const AI_TOOLS = [
  FEATURED_AI_TOOL,
  'DALL-E 3 (ChatGPT)',
  'Meta AI',
  'Midjourney',
  'Stable Diffusion',
  'Leonardo AI',
  'Firefly',
  'Other',
] as const;

export const OTHER_AI_TOOL = 'Other';

/** Anything not in the list is a custom tool typed under "Other". */
export const isKnownTool = (tool: string) => (AI_TOOLS as readonly string[]).includes(tool);
