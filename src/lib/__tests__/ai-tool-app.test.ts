import { describe, expect, it } from '@jest/globals';

import { AI_TOOLS } from '@/constants/ai-tools';
import apps from '@/constants/ai-tool-apps.json';
import { toolApp } from '@/lib/ai-tool-app';

describe('toolApp', () => {
  it('only lists tools spelled exactly as prompts store them', () => {
    // A misspelt key would never match prompts.ai_tool, and its button would
    // silently never show.
    for (const key of Object.keys(apps)) {
      expect(AI_TOOLS as readonly string[]).toContain(key);
    }
  });

  it('finds Gemini and ChatGPT, with their apps and websites', () => {
    expect(toolApp('NANO BANANA (Gemini)')).toMatchObject({
      name: 'Gemini',
      android: 'com.google.android.apps.bard',
      web: 'https://gemini.google.com/app',
    });
    expect(toolApp('DALL-E 3 (ChatGPT)')?.name).toBe('ChatGPT');
  });

  it('sends Midjourney to its website, which has no Android app', () => {
    expect(toolApp('Midjourney')).toEqual({ name: 'Midjourney', web: 'https://www.midjourney.com/imagine' });
  });

  it('offers nothing where there is no single place to go', () => {
    expect(toolApp('Stable Diffusion')).toBeNull();
    expect(toolApp('Other')).toBeNull();
    expect(toolApp('Some custom tool')).toBeNull();
  });

  it('uses only https websites', () => {
    for (const app of Object.values(apps)) {
      expect(app.web.startsWith('https://')).toBe(true);
    }
  });
});
