// Expo's default Metro config, with Sentry's hook so crash reports from
// release builds point at the original source lines instead of the bundle.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
