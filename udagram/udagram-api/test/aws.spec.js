const assert = require('assert');
const http = require('http');
const AWS = require('aws-sdk');
const chai = require('chai');
const express = require('express');
const jwt = require('jsonwebtoken');

chai.use(require('chai-http'));

describe('S3 signing with an EC2 instance role', function () {
  this.timeout(10000);
  let server;
  let credentials;
  let aws;
  let originalCredentials;
  let originalEnv;
  let app;
  let FeedItem;
  let originalFind;
  let originalSave;
  let denyMetadata = false;

  before(function (done) {
    originalEnv = {};
    for (const [key, value] of Object.entries({
      POSTGRES_USERNAME: 'test-user',
      POSTGRES_DB: 'test-db',
      POSTGRES_HOST: 'localhost',
      JWT_SECRET: 'test-secret',
      AWS_BUCKET: 'test-bucket',
      AWS_REGION: 'us-east-1'
    })) {
      originalEnv[key] = process.env[key];
      process.env[key] = value;
    }
    originalEnv.AWS_EC2_METADATA_DISABLED = process.env.AWS_EC2_METADATA_DISABLED;
    delete process.env.AWS_EC2_METADATA_DISABLED;
    originalEnv.POSTGRES_SSL_CA = process.env.POSTGRES_SSL_CA;
    delete process.env.POSTGRES_SSL_CA;

    require('ts-node/register/transpile-only');
    aws = require('../src/aws');
    originalCredentials = aws.s3.config.credentials;
    FeedItem = require('../src/controllers/v0/feed/models/FeedItem').FeedItem;
    require('../src/sequelize').sequelize.addModels([FeedItem]);
    originalFind = FeedItem.findAndCountAll;
    originalSave = FeedItem.prototype.save;
    app = express();
    app.use(express.json());
    app.use('/feed', require('../src/controllers/v0/feed/routes/feed.router').FeedRouter);
    app.use((error, req, res, next) => res.status(500).send({ message: 'Signing failed' }));
    server = http.createServer((req, res) => {
      if (denyMetadata) {
        res.statusCode = 401;
        return res.end();
      }
      if (req.method === 'PUT' && req.url === '/latest/api/token') {
        return res.end('test-token');
      }
      if (req.headers['x-aws-ec2-metadata-token'] !== 'test-token') {
        res.statusCode = 401;
        return res.end();
      }
      if (req.url === '/latest/meta-data/iam/security-credentials/') {
        return res.end('test-role');
      }
      if (req.url === '/latest/meta-data/iam/security-credentials/test-role') {
        return res.end(JSON.stringify({
          AccessKeyId: 'test-access-key',
          SecretAccessKey: 'test-secret-key',
          Token: 'test-session-token',
          Expiration: '2099-01-01T00:00:00Z'
        }));
      }
      res.statusCode = 404;
      res.end();
    });
    server.listen(0, '127.0.0.1', () => {
      credentials = new AWS.EC2MetadataCredentials({
        host: `127.0.0.1:${server.address().port}`,
        maxRetries: 0,
        httpOptions: { timeout: 1000 }
      });
      aws.s3.config.credentials = credentials;
      done();
    });
  });

  after(function (done) {
    aws.s3.config.credentials = originalCredentials;
    FeedItem.findAndCountAll = originalFind;
    FeedItem.prototype.save = originalSave;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    server.close(done);
  });

  it('loads credentials from an IMDSv2-only metadata service', function (done) {
    credentials.get(error => {
      if (error) return done(error);
      assert.strictEqual(credentials.accessKeyId, 'test-access-key');
      done();
    });
  });

  it('asynchronously signs URLs using freshly loaded instance credentials', async function () {
    credentials.expired = true;
    const url = await aws.getPutSignedUrl('photo.jpg');
    assert.strictEqual(new URL(url).pathname, '/photo.jpg');
    assert.ok(new URL(url).searchParams.has('X-Amz-Signature'));
  });

  it('returns resolved signed URLs from feed and upload routes', async function () {
    FeedItem.findAndCountAll = async () => ({ count: 1, rows: [{ url: 'photo.jpg' }] });
    FeedItem.prototype.save = async function () { return this; };
    const token = jwt.sign({ id: 1 }, 'test-secret');

    credentials.expired = true;
    const feed = await chai.request(app).get('/feed');
    assert.strictEqual(feed.body.count, 1);
    assert.ok(new URL(feed.body.rows[0].url).searchParams.has('X-Amz-Signature'));

    credentials.expired = true;
    const upload = await chai.request(app).get('/feed/signed-url/new.jpg')
      .set('Authorization', `Bearer ${token}`);
    assert.strictEqual(upload.status, 201);
    assert.ok(new URL(upload.body.url).searchParams.has('X-Amz-Signature'));

    credentials.expired = true;
    const created = await chai.request(app).post('/feed')
      .set('Authorization', `Bearer ${token}`)
      .send({ caption: 'Test photo', url: 'new.jpg' });
    assert.strictEqual(created.status, 201);
    assert.ok(new URL(created.body.url).searchParams.has('X-Amz-Signature'));
  });

  it('returns an error when instance credentials cannot be loaded', async function () {
    denyMetadata = true;
    aws.s3.config.credentials = new AWS.EC2MetadataCredentials({
      host: `127.0.0.1:${server.address().port}`,
      maxRetries: 0,
      httpOptions: { timeout: 1000 }
    });
    const token = jwt.sign({ id: 1 }, 'test-secret');
    try {
      const response = await chai.request(app).get('/feed/signed-url/new.jpg')
        .set('Authorization', `Bearer ${token}`);
      assert.strictEqual(response.status, 500);
    } finally {
      denyMetadata = false;
      aws.s3.config.credentials = credentials;
    }
  });
});
