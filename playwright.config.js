const { defineConfig } = require('@playwright/test');

// The real server, started like in production, on a port of its own. Workers inherit it
process.env.PORT ??= String(20000 + (process.pid % 20000));
const baseURL = `http://localhost:${process.env.PORT}`;

module.exports = defineConfig({
  testDir: 'test/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL,
    // The Google Chrome that is installed, so nothing has to be downloaded
    channel: 'chrome',
    launchOptions: { args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox'] : [] },
    trace: 'retain-on-failure',
  },
  webServer: {
    // stop.js lets the server end normally, which is when Node writes its coverage
    command: 'node --require ./test/support/stop.js server.js',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});
