/**
 * Lets Paro open the AI apps its prompts are written for (Gemini, ChatGPT and
 * the rest) after a copy. Since Android 11 an app can only find another app
 * it names in its manifest's <queries>, so each one is listed here, from the
 * same file the app reads in src/lib/ai-tool-app.ts.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const apps = require('../src/constants/ai-tool-apps.json');

module.exports = function withAiToolQueries(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.queries = manifest.queries ?? [{}];
    const queries = manifest.queries[0];
    queries.package = queries.package ?? [];

    for (const { android } of Object.values(apps)) {
      if (!android) continue;
      if (queries.package.some((entry) => entry.$['android:name'] === android)) continue;
      queries.package.push({ $: { 'android:name': android } });
    }
    return config;
  });
};
