'use strict';

const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { validateApiUrl } = require('./build-production');

assert.strictEqual(validateApiUrl('https://api.example.com/api/v0/'), 'https://api.example.com/api/v0');
for (const value of ['', 'not-a-url', 'ftp://example.com', 'https://user:password@example.com',
  'https://example.com/api/v0?token=secret', 'https://example.com/api/v0#fragment']) {
  assert.throws(() => validateApiUrl(value));
}

const proxyPath = path.join(__dirname, 'proxy.conf.js');
function loadProxy(apiUrl) {
  return spawnSync(process.execPath, ['-e',
    `console.log(JSON.stringify(require(${JSON.stringify(proxyPath)})))`
  ], { env: { ...process.env, API_URL: apiUrl }, encoding: 'utf8' });
}
const proxy = loadProxy('http://127.0.0.1:8123/custom/v0/');
assert.strictEqual(proxy.status, 0, proxy.stderr);
assert.deepStrictEqual(JSON.parse(proxy.stdout)['/api/v0'], {
  target: 'http://127.0.0.1:8123',
  secure: true,
  changeOrigin: true,
  pathRewrite: { '^/api/v0': '/custom/v0' }
});
assert.notStrictEqual(loadProxy('').status, 0);
console.log('Frontend API URL configuration tests passed');
