# Hosting a Full-Stack Application

## 🚀 Live Deployment

**Frontend Application:** http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com

**API Server:** http://udagram-api-env-1.eba-c7epgf35.us-east-1.elasticbeanstalk.com

**CI/CD Pipeline:** Automated deployment via CircleCI on push to `main` branch

[CircleCI workflow #26](https://app.circleci.com/pipelines/github/Itc47p/Udacity-Udagram_final/26/workflows/7b707a1f-e3cc-40c7-8872-e9c843ceda10)
shows successful API and frontend deployment jobs for commit `7dd33cc`.
A [workflow screenshot](screenshots/circleci-build-success.png) also shows
the deployment sequence. Workflow #26 used the previous, non-blocking
verification checks; the current pipeline fails if verification fails.

## Documentation

- [Infrastructure](docs/INFRASTRUCTURE.md)
- [Application dependencies](docs/APP_DEPENDENCIES.md)
- [Pipeline process](docs/PIPELINE.md)
- [Infrastructure and pipeline diagrams](docs/DIAGRAMS.md)

---

### **You can use you own project completed in previous courses or use the provided Udagram app for completing this final project.**

---

In this project you will learn how to take a newly developed Full-Stack application built for a retailer and deploy it to a cloud service provider so that it is available to customers. You will use the aws console to start and configure the services the application needs such as a database to store product information and a web server allowing the site to be discovered by potential customers. You will modify your package.json scripts and replace hard coded secrets with environment variables in your code.

After the initial setup, you will learn to interact with the services you started on aws and will deploy manually the application a first time to it. As you get more familiar with the services and interact with them through a CLI, you will gradually understand all the moving parts.

You will then register for a free account on CircleCi and connect your Github account to it. Based on the manual steps used to deploy the app, you will write a config.yml file that will make the process reproducible in CircleCi. You will set up the process to be executed automatically based when code is pushed on the main Github branch.

The project will also include writing documentation and runbooks covering the operations of the deployment process. Those runbooks will serve as a way to communicate with future developers and anybody involved in diagnosing outages of the Full-Stack application.

# Udagram

This application is provided to you as an alternative starter project if you do not wish to host your own code done in the previous courses of this nanodegree. The udagram application is a fairly simple application that includes all the major components of a Full-Stack web application.



### Dependencies

```
- Node 16 and npm 8 for the current legacy starter toolchain. Node 16 is
  end-of-life; the application and dependencies need upgrading before a
  security-sensitive production deployment.
- The API also targets Node 22 for Elastic Beanstalk. Its configuration tests
  and packaged startup have been checked locally, but AWS deployment has not
  yet been verified. The frontend build and tests still use Node 16.
- The API uses the end-of-support AWS SDK for JavaScript v2. It needs migration
  to v3 before a security-sensitive production deployment.
- PostgreSQL (local or RDS).
- AWS CLI v2 and an S3 media bucket for photo uploads and deployment.

```

### Installation

1. Start PostgreSQL and create a database for Udagram.
2. In `udagram/udagram-api`, run `npm install`, copy `.env.example` to `.env`,
   and fill in the required database settings and a strong `JWT_SECRET`.
   See [API configuration](udagram/udagram-api/src/config/README.md).
   Environment variables already exported in the shell also work.
3. Run `npm run dev` in the API folder.
4. In a separate terminal, run `npm install` and
   `API_URL=http://localhost:8080/api/v0 npm start` in
   `udagram/udagram-frontend`, substituting your API URL. Open http://localhost:4200.
   The development server proxies API requests to `API_URL`.

Photo uploads require an S3 media bucket and AWS credentials. AWS resources
can incur charges; review your course's AWS instructions and budget first.
The deployment scripts still require AWS setup.

Run `npm run build` from the repository root to build both applications.
The API build produces `udagram/udagram-api/www/Archive.zip`; connecting that
archive to an Elastic Beanstalk environment is a separate deployment step.
The frontend build uses the development configuration. To build for production:

```bash
cd udagram/udagram-frontend
API_URL=https://your-api-host/api/v0 npm run build:production
```

`API_URL` is public browser configuration, not a place for secrets. The build
writes it to `www/assets/runtime-config.js`. A production build without a valid
URL fails instead of pointing to localhost. After configuring AWS, set
`FRONTEND_BUCKET` to the frontend bucket name and run `npm run deploy` from the
frontend folder with `API_URL` also set. The deployment script does not change
bucket permissions or delete old objects; the bucket must be configured for
hosting separately. Use HTTPS for a public deployment.

## Testing

Run `npm test` from the repository root to run the API configuration and
frontend unit tests. The frontend tests require Chrome or a compatible browser.
Run `npm run frontend:e2e` from the root for end-to-end tests.

The CircleCI workflow installs dependencies, runs unit tests, and builds both
applications on pushes. It also tests and builds the API with Node 22. On the
main branch it deploys to AWS using the settings described in
[Pipeline.md](Pipeline.md). Configure those variables in CircleCI before use;
production secrets must not be committed to the repository.

### Unit Tests:

Unit tests are using the Jasmine Framework.

### End to End Tests:

The e2e tests are using Protractor and Jasmine.

## Built With

- [Angular](https://angular.io/) - Single Page Application Framework
- [Node](https://nodejs.org) - Javascript Runtime
- [Express](https://expressjs.com/) - Javascript API Framework

## License

[License](LICENSE.txt)
