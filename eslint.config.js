const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['coverage/', 'test-results/'] },
  js.configs.recommended,
  { languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  // Part of these runs in the page itself
  { files: ['test/e2e/**'], languageOptions: { globals: globals.browser } },
];
