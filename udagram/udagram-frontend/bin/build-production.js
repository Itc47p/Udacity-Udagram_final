'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function validateApiUrl(value) {
  if (!value) {
    throw new Error('Set API_URL to the public API URL, including /api/v0');
  }

  let url;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error('API_URL must be an absolute HTTP or HTTPS URL');
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('API_URL must be HTTP or HTTPS and must not contain credentials, a query, or a fragment');
  }

  return url.href.replace(/\/+$/, '');
}

function build() {
  const apiHost = validateApiUrl(process.env.API_URL);
  const cli = require.resolve('@angular/cli/bin/ng');
  const result = spawnSync(process.execPath, [cli, 'build', '--prod'], { stdio: 'inherit' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exitCode = result.status || 1;
    return;
  }

  const output = path.join(__dirname, '../www/assets/runtime-config.js');
  fs.writeFileSync(output, `window.udagramConfig = ${JSON.stringify({ apiHost })};\n`);
}

if (require.main === module) {
  build();
}

module.exports = { validateApiUrl };
