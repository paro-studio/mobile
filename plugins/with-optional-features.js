/**
 * Marks hardware Paro does not need as optional, so Google Play offers the
 * app on every device. Android otherwise assumes it from other settings:
 *
 * - android.hardware.wifi, because expo-network reads the Wi-Fi state to tell
 *   whether the phone is online. Paro works on mobile data just as well.
 * - android.hardware.screen.portrait, because the app is locked to portrait.
 *   It still runs on a screen that cannot turn upright, letterboxed.
 *
 * Play flagged both on the build 12 release.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const OPTIONAL = ['android.hardware.wifi', 'android.hardware.screen.portrait'];

module.exports = function withOptionalFeatures(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] ?? [];
    const features = manifest['uses-feature'];

    for (const name of OPTIONAL) {
      const existing = features.find((feature) => feature.$['android:name'] === name);
      if (existing) existing.$['android:required'] = 'false';
      else features.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }
    return config;
  });
};
