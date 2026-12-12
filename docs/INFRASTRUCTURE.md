# Infrastructure

Udagram uses three AWS services and CircleCI:

1. **Elastic Beanstalk** hosts the Node.js API. Its environment runs the
   application version deployed by CircleCI and can use an instance role for
   S3 media access. [Environment screenshot](../screenshots/elastic-beanstalk.png).
2. **Amazon RDS for PostgreSQL** stores users and feed records. The API connects
   using its configured database endpoint and credentials.
   [Database screenshot](../screenshots/rds.png).
3. **Amazon S3** hosts the frontend's static files, stores uploaded media, and
   holds API deployment archives. The frontend and media use separate buckets.
   [Frontend bucket screenshot](../screenshots/s3.png).
4. **CircleCI** installs dependencies, tests and builds both applications,
   supplies deployment configuration, and deploys to AWS.

Supporting AWS resources include the EC2 instance managed by Beanstalk, IAM
permissions, security groups, networking, and CloudWatch logs. The API needs
network access to RDS and permission to sign requests for the media bucket.
CircleCI needs permissions for its deployment operations.

Production configuration is supplied through CircleCI and Elastic Beanstalk;
credentials must not be committed. AWS resources can incur charges.
See [deployment configuration](PIPELINE.md#deployment-configuration) and the
[API configuration reference](../udagram/udagram-api/src/config/README.md).

See the [current infrastructure and pipeline diagrams](DIAGRAMS.md).
