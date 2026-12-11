// Sentry's Expo Metro config: adds Debug IDs to bundles and source maps so
// production stack traces are readable, and reports render errors caught by
// Expo Router's per-route ErrorBoundary.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname, {
  autoWrapExpoRouterErrorBoundary: true,
});
