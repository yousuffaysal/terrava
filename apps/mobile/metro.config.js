// Sentry's Expo Metro config: adds Debug IDs to bundles and source maps so
// production stack traces are readable, and reports render errors caught by
// Expo Router's per-route ErrorBoundary.
const fs = require('fs');
const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname, {
  autoWrapExpoRouterErrorBoundary: true,
});

// The Melons brand font is licensed and git-ignored (public repo). Where the
// file exists, `@/theme/brandFont` loads it; elsewhere the committed stub
// (no font, Sora fallback) is used, so a fresh clone still builds.
const melons = path.join(__dirname, 'assets/fonts/Melons.otf');
const withFont = path.join(__dirname, 'src/theme/brandFont.melons.ts');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@/theme/brandFont' && fs.existsSync(melons)) return { type: 'sourceFile', filePath: withFont };
  return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
