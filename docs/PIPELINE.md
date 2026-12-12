# Pipeline process

This process starts on the developer's computer and finishes with the
deployed application:

1. A developer changes and tests the code locally, commits it, and pushes the
   commit to GitHub.
2. GitHub triggers CircleCI. On pushes to any branch, the `build-and-test`
   and `api-node-22` jobs run in parallel.
3. `build-and-test` installs the API and frontend dependencies, runs their
   tests, builds the API and production frontend, and saves the build outputs
   to the CircleCI workspace. `api-node-22` separately tests and builds the
   API with Node.js 22.
4. On `main` only, after both jobs pass, `deploy-api` uploads the API archive
   to S3, applies the CircleCI-provided runtime configuration to Elastic
   Beanstalk, and deploys the new application version. It waits for the
   requested version to become ready and checks the API response.
5. After the API job succeeds, `deploy-frontend` uploads the saved frontend
   build to the S3 website bucket, configures media-bucket CORS, and checks
   that the frontend responds.
6. `verify-deployment` checks both endpoints. A failed check fails the job;
   the checks verify endpoint responses, not every user interaction.

Deployment jobs do not run on other branches. The implementation and job
dependencies are in [CircleCI config](../.circleci/config.yml).
See the [pipeline and infrastructure diagrams](DIAGRAMS.md).
[A successful workflow](https://app.circleci.com/pipelines/github/Itc47p/Udacity-Udagram_final/27/workflows/ae42522b-ae79-41f4-bfa4-0b68e40885ab)
shows both deployment jobs; a [workflow screenshot](../screenshots/circleci-build-success.png)
is also available.

## Deployment configuration

Set the required AWS, database, JWT, bucket, Beanstalk, and public API
variables in CircleCI project settings. The API deployment passes the runtime
settings to Beanstalk before deploying; AWS credentials are used by CircleCI
and are not passed to the application. The frontend build receives the public
`API_URL` in its runtime configuration; it must not contain secrets.

![CircleCI environment variable names with values cropped out](../screenshots/Environment_variables.png)

The full variable list and optional TLS setting are described in the
[pipeline configuration reference](../Pipeline.md#4-environment-variables)
and [API configuration reference](../udagram/udagram-api/src/config/README.md).
