const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const apiRoot = path.resolve(__dirname, '..');
const configPath = path.join(apiRoot, 'src/config/config.ts');
const register = require.resolve('ts-node/register/transpile-only');
let testDirectory;

function loadConfig(overrides) {
  const env = {
    ...process.env,
    TS_NODE_PROJECT: path.join(apiRoot, 'tsconfig.json'),
    POSTGRES_USERNAME: 'test-user',
    POSTGRES_DB: 'test-db',
    POSTGRES_HOST: '/tmp',
    JWT_SECRET: 'test-secret',
    ...overrides
  };
  for (const key of Object.keys(env)) {
    if (env[key] === undefined) {
      delete env[key];
    }
  }
  return spawnSync(process.execPath, [
    '-r', register, '-e',
    `const config = require(${JSON.stringify(configPath)}).config; console.log(config.port);`
  ], { cwd: testDirectory, env, encoding: 'utf8' });
}

describe('API configuration', function () {
  this.timeout(10000);

  before(function () {
    testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'udagram-config-test-'));
  });

  after(function () {
    fs.rmdirSync(testDirectory);
  });

  it('uses the default port or the configured port', function () {
    const defaultPort = loadConfig({ PORT: undefined });
    const configuredPort = loadConfig({ PORT: '8123' });
    assert.strictEqual(defaultPort.status, 0, defaultPort.stderr);
    assert.strictEqual(defaultPort.stdout.trim(), '8080');
    assert.strictEqual(configuredPort.status, 0, configuredPort.stderr);
    assert.strictEqual(configuredPort.stdout.trim(), '8123');
  });

  it('rejects invalid ports', function () {
    for (const port of ['', '0', '65536', 'abc']) {
      const result = loadConfig({ PORT: port });
      assert.notStrictEqual(result.status, 0);
      assert.match(result.stderr, /PORT must be an integer between 1 and 65535/);
    }
  });

  it('reports missing required configuration without printing secret values', function () {
    for (const name of ['POSTGRES_USERNAME', 'POSTGRES_DB', 'POSTGRES_HOST', 'JWT_SECRET']) {
      const result = loadConfig({ [name]: '' });
      assert.notStrictEqual(result.status, 0);
      assert.ok(result.stderr.includes(`Missing required environment variable: ${name}`));
      assert.ok(!result.stderr.includes('test-secret'));
    }
  });
});
