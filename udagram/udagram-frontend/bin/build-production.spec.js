'use strict';

const assert = require('assert');
const { validateApiUrl } = require('./build-production');

assert.strictEqual(validateApiUrl('https://api.example.com/api/v0/'), 'https://api.example.com/api/v0');
for (const value of ['', 'not-a-url', 'ftp://example.com', 'https://user:password@example.com',
  'https://example.com/api/v0?token=secret', 'https://example.com/api/v0#fragment']) {
  assert.throws(() => validateApiUrl(value));
}
console.log('Production API URL configuration tests passed');
