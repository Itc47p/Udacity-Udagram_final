
## API environment variables

The API reads environment variables at startup and also loads an optional `.env`
file from its working directory. Copy `.env.example` in the API folder to `.env`
for local use. Never commit `.env` or real credentials.

- `POSTGRES_HOST`, `POSTGRES_USERNAME`, `POSTGRES_DB`: required database connection settings.
- `POSTGRES_PASSWORD`: database password; local socket authentication may not need one.
- `JWT_SECRET`: required secret used to sign tokens. Generate a strong random value,
  keep it private, and use a stable value across API restarts.
- `PORT`: API listening port, defaulting to 8080.
- `AWS_REGION` and `AWS_BUCKET`: region and bucket **name** for media uploads.
  Uploads additionally require AWS credentials or an IAM role with access to the bucket.
- `URL`: frontend URL, used for logging.

Store production values in the deployment environment, not in source control.

