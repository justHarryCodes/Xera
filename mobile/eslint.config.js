// The app's own lint setup (kept apart from the web project's config one folder up).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'expo-env.d.ts'] },
]);
