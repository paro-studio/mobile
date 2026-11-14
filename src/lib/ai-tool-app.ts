import { requireOptionalNativeModule } from 'expo';
import { Linking, Platform } from 'react-native';

import apps from '@/constants/ai-tool-apps.json';

/** Where a prompt's AI tool lives: its Android app if it has one, and its website. */
export type ToolApp = { name: string; android?: string; web: string };

/**
 * The app for a prompt's `ai_tool`, or null when there is nowhere sensible to
 * send people: Stable Diffusion has no single app or site, and a custom tool
 * typed under "Other" could be anything.
 */
export function toolApp(aiTool: string): ToolApp | null {
  return (apps as Record<string, ToolApp>)[aiTool] ?? null;
}

// Loaded only if this build has it, so an older build never crashes on it.
const launcher = requireOptionalNativeModule<{ openApplication(packageName: string): void }>(
  'ExpoIntentLauncher'
);

/**
 * Opens the tool's app when it is installed, and its website when it is not,
 * so nobody hits a dead end. The prompt is already on the clipboard; it is
 * never put in the address.
 */
export async function openToolApp(app: ToolApp) {
  if (Platform.OS === 'android' && app.android && launcher) {
    try {
      launcher.openApplication(app.android);
      return;
    } catch {
      // Not installed: the website below.
    }
  }
  await Linking.openURL(app.web);
}
