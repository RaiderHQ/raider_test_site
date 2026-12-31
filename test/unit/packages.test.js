const assert = require('node:assert/strict');
const { test } = require('node:test');
const { packages } = require('../../package-lock.json');

// The first versions without the problems the scan found. The scan itself also knows newer ones
const fixed = { 'body-parser': '2.4.0', 'path-to-regexp': '8.4.0', 'proxy-addr': '2.0.8', qs: '6.16.1' };

for (const [name, version] of Object.entries(fixed)) {
  test(`every copy of ${name} is ${version} or newer`, () => {
    const found = Object.entries(packages).filter(([path]) => path.endsWith(`node_modules/${name}`));
    assert.ok(found.length, name);
    for (const [path, { version: locked }] of found) {
      assert.ok(String(locked).localeCompare(version, 'en', { numeric: true }) >= 0, `${path} is ${locked}`);
    }
  });
}
