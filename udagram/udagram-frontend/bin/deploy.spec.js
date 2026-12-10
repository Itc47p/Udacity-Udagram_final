'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'udagram-deploy-test-'));
const awsPath = path.join(directory, 'aws');
const log = path.join(directory, 'aws.log');
const script = path.join(__dirname, 'deploy.sh');

try {
  fs.writeFileSync(awsPath, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$AWS_LOG"\n', { mode: 0o755 });
  const env = { ...process.env, PATH: `${directory}:${process.env.PATH}`, AWS_LOG: log };

  const missing = spawnSync('bash', [script], { cwd: directory, env: { ...env, FRONTEND_BUCKET: '' }, encoding: 'utf8' });
  assert.notStrictEqual(missing.status, 0);
  assert.ok(missing.stderr.includes('Set FRONTEND_BUCKET'));

  const invalid = spawnSync('bash', [script], { cwd: directory, env: { ...env, FRONTEND_BUCKET: 's3://bucket' }, encoding: 'utf8' });
  assert.notStrictEqual(invalid.status, 0);
  assert.ok(!fs.existsSync(log));

  const valid = spawnSync('bash', [script], { cwd: directory, env: { ...env, FRONTEND_BUCKET: 'frontend-test-bucket' }, encoding: 'utf8' });
  assert.strictEqual(valid.status, 0, valid.stderr);
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n');
  assert.strictEqual(calls.length, 3);
  assert.ok(calls[0].includes('s3://frontend-test-bucket/'));
  assert.ok(calls[1].includes('./www/index.html'));
  assert.ok(calls[2].includes('./www/assets/runtime-config.js'));
  assert.ok(calls[2].includes('--cache-control='));
  console.log('Frontend deployment script tests passed');
} finally {
  if (fs.existsSync(log)) fs.unlinkSync(log);
  fs.unlinkSync(awsPath);
  fs.rmdirSync(directory);
}
