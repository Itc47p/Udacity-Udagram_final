const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const apiRoot = path.resolve(__dirname, '..');
const sequelizePath = path.join(apiRoot, 'src/sequelize.ts');
const register = require.resolve('ts-node/register/transpile-only');
let testDirectory;
let caPath;

function loadOptions(caFile) {
  const env = {
    ...process.env,
    TS_NODE_PROJECT: path.join(apiRoot, 'tsconfig.json'),
    POSTGRES_USERNAME: 'test-user',
    POSTGRES_DB: 'test-db',
    POSTGRES_HOST: 'localhost',
    JWT_SECRET: 'test-secret'
  };
  if (caFile === undefined) {
    delete env.POSTGRES_SSL_CA;
  } else {
    env.POSTGRES_SSL_CA = caFile;
  }
  return spawnSync(process.execPath, [
    '-r', register, '-e',
    `const options = require(${JSON.stringify(sequelizePath)}).sequelize.options;
     console.log(JSON.stringify(options.dialectOptions || null));`
  ], { cwd: testDirectory, env, encoding: 'utf8' });
}

describe('PostgreSQL TLS configuration', function () {
  this.timeout(10000);

  before(function () {
    testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'udagram-db-tls-test-'));
    caPath = path.join(testDirectory, 'ca.pem');
    fs.writeFileSync(caPath, 'test CA');
  });

  after(function () {
    fs.unlinkSync(caPath);
    fs.rmdirSync(testDirectory);
  });

  it('preserves local connections when no CA is configured', function () {
    const result = loadOptions(undefined);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.strictEqual(result.stdout.trim(), 'null');
  });

  it('enables certificate verification with the configured CA', function () {
    const result = loadOptions(caPath);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.deepStrictEqual(JSON.parse(result.stdout), {
      ssl: { ca: 'test CA', rejectUnauthorized: true }
    });
  });

  it('fails when the configured CA file cannot be read', function () {
    const result = loadOptions(path.join(testDirectory, 'missing.pem'));
    assert.notStrictEqual(result.status, 0);
    assert.match(result.stderr, /ENOENT/);
  });

  it('rejects an empty CA file', function () {
    const emptyPath = path.join(testDirectory, 'empty.pem');
    fs.writeFileSync(emptyPath, '');
    try {
      const result = loadOptions(emptyPath);
      assert.notStrictEqual(result.status, 0);
      assert.match(result.stderr, /POSTGRES_SSL_CA must point to a non-empty CA/);
    } finally {
      fs.unlinkSync(emptyPath);
    }
  });
});
