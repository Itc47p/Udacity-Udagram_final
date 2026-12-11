
## API environment variables

The API reads environment variables at startup and also loads an optional `.env`
file from its working directory. Copy `.env.example` in the API folder to `.env`
for local use. Never commit `.env` or real credentials.

- `POSTGRES_HOST`, `POSTGRES_USERNAME`, `POSTGRES_DB`: required database connection settings.
- `POSTGRES_PASSWORD`: database password; local socket authentication may not need one.
- `POSTGRES_SSL_CA`: path to a PEM CA bundle; enables TLS with certificate and
  hostname verification. Leave unset for the existing local socket setup. For
  RDS in `us-east-1`, set it to `certs/us-east-1-bundle.pem` in the packaged
  API's working directory and use the RDS endpoint as `POSTGRES_HOST`.
  The bundled public CA certificates come from the
  [AWS RDS regional bundle](https://truststore.pki.rds.amazonaws.com/us-east-1/us-east-1-bundle.pem);
  check AWS certificate rotation guidance and update the bundle when needed.
- `JWT_SECRET`: required secret used to sign tokens. Generate a strong random value,
  keep it private, and use a stable value across API restarts.
- `PORT`: API listening port, defaulting to 8080.
- `AWS_REGION` and `AWS_BUCKET`: region and bucket **name** for media uploads.
  Uploads additionally require AWS credentials or an IAM role with access to the bucket.
- `URL`: frontend URL, used for logging.

Store production values in CircleCI settings, not in source control. The
deployment job updates the Elastic Beanstalk environment before deploying
the application; see [Pipeline.md](../../../../Pipeline.md). Restrict access
to both CircleCI and the Beanstalk environment configuration.

