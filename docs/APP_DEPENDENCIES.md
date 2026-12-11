# Application dependencies

## Required software

| Dependency | Purpose |
| --- | --- |
| Node.js 16 and npm | Install dependencies and build/test the legacy Angular frontend; CircleCI also builds the API with Node 16. |
| Node.js 22 | API compatibility testing and the Elastic Beanstalk runtime. |
| PostgreSQL | Database used locally or through Amazon RDS. |
| AWS CLI and AWS access | Deployment and S3 operations; the CI jobs install the CLI. |
| Chrome or compatible browser | Frontend Karma tests. |

Node.js 16 and AWS SDK for JavaScript v2 are end-of-support and should be
upgraded before a security-sensitive production deployment.

## Application libraries

- **Frontend:** Angular 8, Ionic 4, RxJS and TypeScript. Angular CLI builds the
  application; Jasmine and Karma run the frontend tests.
- **API:** Express, Sequelize, the `pg` PostgreSQL driver, AWS SDK v2,
  `jsonwebtoken`, bcryptjs and TypeScript. Mocha runs the API tests.
- **CI:** CircleCI runs the jobs and uses the AWS CLI to deploy the API and
  frontend.

The package manifests and lockfiles are the source of truth for exact
dependencies: [frontend package.json](../udagram/udagram-frontend/package.json)
and [API package.json](../udagram/udagram-api/package.json). The pipeline
installs each project's lockfile with `npm ci --legacy-peer-deps`.

For local setup and test commands, see the [README](../README.md#installation)
and [API configuration](../udagram/udagram-api/src/config/README.md).
