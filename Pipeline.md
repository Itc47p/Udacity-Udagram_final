# CI/CD Pipeline Documentation

For the current end-to-end process, see [docs/PIPELINE.md](docs/PIPELINE.md).
The details below include historical examples; the CircleCI configuration is
the source of truth for job commands.

This document defines the structure and functional flow of the CircleCI pipeline configured for the Udagram project.

---

## Pipeline Overview

```
Developer Push to main
       │
       ▼
   GitHub Webhook
       │
       ▼
  CircleCI Triggered
       │
       ├─────────────────────────┐
       │                         │
       ▼                         ▼
 build-and-test         api-node-22 (parallel)
       │                         │
       └─────────────┬───────────┘
                     │ (all pass)
                     ▼
              deploy-api
                     │
                     ▼
           deploy-frontend
                     │
                     ▼
           verify-deployment
                     │
                     ▼
        ✅ Deployment Complete
```

---

## 1. Pipeline Trigger

### Branch Filter
- **Active Branch:** `main` only
- **Other Branches:** No pipeline execution
- **Webhook Source:** GitHub push events
- **Automatic:** No manual trigger needed

### Configuration
```yaml
# .circleci/config.yml
filters:
  branches:
    only:
      - main
```

### Trigger Flow
```
1. Developer commits to main branch
   │
2. Git push to GitHub (origin/main)
   │
3. GitHub sends webhook to CircleCI
   │
4. CircleCI receives event
   │
5. Workflow starts automatically
   │
6. All 5 jobs begin execution
```

---

## 2. Job Execution Flow

### Job Dependencies
```
                   build-and-test
                    /             \
                   /               \
                  ▼                 ▼
          deploy-api          api-node-22
                  \               /
                   \             /
                    ▼           ▼
                deploy-frontend
                      │
                      ▼
              verify-deployment
                      │
                      ▼
                  Pipeline End
```

**Execution Timeline:**
1. **build-and-test** & **api-node-22** run in parallel (5-10 min)
2. **deploy-api** waits for both to pass (5-10 min)
3. **deploy-frontend** waits for deploy-api (3-5 min)
4. **verify-deployment** waits for deploy-frontend (1-2 min)
5. **Total Pipeline Time:** ~15-25 minutes

---

## 3. Job Details

### Job 1: build-and-test

**Purpose:** Build and test both frontend and backend applications

**Docker Image:** `cimg/node:16`

**Steps:**

1. **Checkout Code**
   - Clones GitHub repository
   - Checks out commit that triggered workflow
   
2. **Install Frontend Dependencies**
   ```bash
   cd udagram/udagram-frontend
   npm install
   ```
   - Installs Angular, Ionic, TypeScript
   - Resolves dependency tree
   - Duration: ~2-3 minutes

3. **Install Backend Dependencies**
   ```bash
   cd udagram/udagram-api
   npm install
   ```
   - Installs Express, Sequelize, AWS SDK
   - Resolves backend dependency tree
   - Duration: ~2-3 minutes

4. **Frontend Build**
   ```bash
   cd udagram/udagram-frontend
   npm run build
   ```
   - Compiles Angular/TypeScript to JavaScript
   - Runs webpack bundling
   - Generates static files in `www/` folder
   - Duration: ~1-2 minutes

5. **Backend TypeScript Compilation**
   ```bash
   cd udagram/udagram-api
   npm run build
   ```
   - Compiles TypeScript to JavaScript
   - Outputs to `www/` folder
   - Duration: ~30-60 seconds

6. **Frontend Unit Tests**
   ```bash
   cd udagram/udagram-frontend
   npm test
   ```
   - Runs Jasmine test suite
   - Requires Chrome browser
   - Duration: ~1-2 minutes

7. **Backend Unit Tests**
   ```bash
   cd udagram/udagram-api
   npm test
   ```
   - Runs Jest test suite
   - Tests API endpoints, database integration
   - Duration: ~1-2 minutes

**Output:**
- ✅ All tests pass
- ❌ Build fails and stops if any test fails

**Failure Handling:**
- Stops entire workflow
- Sends failure notification
- No deployment occurs

---

### Job 2: api-node-22

**Purpose:** Test API compatibility with Node.js 22 (target platform)

**Docker Image:** `cimg/node:22`

**Steps:**

1. **Checkout Code**
   - Clones repository
   
2. **Install Dependencies**
   ```bash
   cd udagram/udagram-api
   npm install
   ```
   - Uses Node 22 instead of Node 16
   
3. **Build with Node 22**
   ```bash
   npm run build
   ```
   - Compiles TypeScript with Node 22
   - Checks for version compatibility
   
4. **Run Tests with Node 22**
   ```bash
   npm test
   ```
   - Verifies API works with Node 22

**Purpose of Parallel Testing:**
- Ensures API works with current/target Node version
- Catches compatibility issues early
- Validates future deployment environment

**Failure Handling:**
- If Node 22 tests fail, deployment is blocked
- Indicates API needs updates for newer Node

---

### Job 3: deploy-api

**Purpose:** Deploy API to AWS Elastic Beanstalk

**Docker Image:** `cimg/base:stable`

**Prerequisites:** build-and-test and api-node-22 must pass

**Steps:**

1. **Checkout Code**
   - Clones repository

2. **Install AWS CLI**
   ```bash
   sudo apt-get update && sudo apt-get install -y awscli
   ```
   - Installs AWS command-line tools
   - Required for AWS operations

3. **Archive API for Deployment**
   ```bash
   cd udagram/udagram-api
   zip -r www/Archive.zip www/ .npmrc Procfile
   ```
   - Packages compiled code, dependencies, Procfile
   - Creates timestamped archive
   - Size: ~50-100 MB

4. **Upload Archive to S3**
   ```bash
   aws s3 cp udagram/udagram-api/www/Archive.zip \
     s3://${AWS_EB_ARCHIVE_BUCKET}/Archive-${timestamp}.zip
   ```
   - Uploads to deployment bucket
   - Creates backup for rollback

5. **Wait for Beanstalk Environment Ready**
   ```bash
   # Poll describe-environments until the status is Ready
   aws elasticbeanstalk describe-environments \
     --environment-name "${EB_ENV_NAME}" \
     --region "${AWS_REGION}" \
     --query 'Environments[0].Status' --output text
   ```
   - Checks if environment is in "Ready" state
   - Prevents deployment to unstable environment
   - Polls up to 60 times at five-second intervals

6. **Create Elastic Beanstalk Application Version**
   ```bash
   aws elasticbeanstalk create-application-version \
     --application-name ${EB_APP_NAME} \
     --version-label build-${BUILD_NUM} \
     --source-bundle S3Bucket=${BUCKET},S3Key=Archive-${timestamp}.zip
   ```
   - Creates new application version
   - Registers archive in Beanstalk
   - Version label: build-69, build-70, etc.

7. **Update Elastic Beanstalk Configuration and Deploy**
   ```bash
   python3 .circleci/configure_api_environment.py
   wait_for_environment_ready
   aws elasticbeanstalk update-environment \
     --application-name ${EB_APP_NAME} \
     --environment-name ${EB_ENV_NAME} \
     --version-label build-${BUILD_NUM}
   wait_for_environment_ready "build-${BUILD_NUM}"
   ```
   - Injects the CircleCI API settings into the environment before deploying
   - Deploys the new application version in a separate update
   - Stops old instances gracefully
   - Starts new instances with updated code
   - Waits for the requested application version to become Ready

8. **Monitor Health Checks**
   - Beanstalk performs automated health checks
   - Validates API responses
   - The job fails if the application does not respond

**Output:**
- ✅ API running with new code
- ✅ Requested version is Ready and the API responds
- ❌ Deployment fails if environment is unstable

**Failure Handling:**
- Deployment stops
- Previous version continues running
- Error logged and notification sent

**Duration:** 5-10 minutes

---

### Job 4: deploy-frontend

**Purpose:** Deploy frontend to AWS S3 static website

**Docker Image:** `cimg/node:16.20-browsers`

**Prerequisites:** deploy-api must pass

**Steps:**

1. **Checkout Code**
   - Clones repository

2. **Install Dependencies**
   ```bash
   sudo apt-get update && sudo apt-get install -y awscli
   ```

3. **Build Frontend with API URL**
   ```bash
   cd udagram/udagram-frontend
   API_URL=${API_URL} npm run build
   ```
   - Builds Angular app
   - Injects API_URL at build time
   - Outputs to `www/` folder
   - API_URL is baked into application code (cannot change post-deployment)

4. **Create S3 Bucket if Needed**
   ```bash
   aws s3api create-bucket \
     --bucket ${FRONTEND_BUCKET} \
     --region ${AWS_REGION}
   ```
   - Checks if bucket exists
   - Creates if missing
   - Skips if already exists

5. **Enable Static Website Hosting**
   ```bash
   aws s3api put-bucket-website \
     --bucket ${FRONTEND_BUCKET} \
     --website-configuration \
     'IndexDocument={Suffix=index.html},ErrorDocument={Key=index.html}'
   ```
   - Enables S3 static website feature
   - Sets index.html as default document
   - Routes 404s to index.html (SPA routing)
   - Makes bucket accessible as website

6. **Set Public Access Policy**
   ```bash
   aws s3api put-public-access-block \
     --bucket ${FRONTEND_BUCKET} \
     --public-access-block-configuration \
     'BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false'
   
   aws s3api put-bucket-policy \
     --bucket ${FRONTEND_BUCKET} \
     --policy file://policy.json
   ```
   - Disables public access restrictions
   - Adds bucket policy allowing public read
   - Makes objects publicly accessible

7. **Upload Frontend Files**
   ```bash
   cd udagram/udagram-frontend
   aws s3 cp --recursive www/ s3://${FRONTEND_BUCKET}/ \
     --region ${AWS_REGION}
   ```
   - Uploads all files (HTML, CSS, JS, assets)
   - ~200+ files
   - Preserves directory structure

8. **Set Cache Headers**
   ```bash
   # index.html - No cache (always fetch fresh)
   aws s3 cp www/index.html s3://${FRONTEND_BUCKET}/index.html \
     --cache-control="max-age=0, no-cache, no-store, must-revalidate" \
     --content-type="text/html"
   
   # Assets - Cache for 1 year (hash-based filenames)
   aws s3 cp www/assets/runtime-config.js \
     s3://${FRONTEND_BUCKET}/assets/runtime-config.js \
     --cache-control="max-age=31536000"
   ```
   - Prevents browser caching index.html
   - Allows aggressive caching for versioned assets
   - Improves performance on repeat visits

9. **Configure CORS on Media Bucket**
   ```bash
   FRONTEND_URL="http://${FRONTEND_BUCKET}.s3-website-${AWS_REGION}.amazonaws.com"
   aws s3api put-bucket-cors \
     --bucket ${MEDIA_BUCKET} \
     --cors-configuration file://cors-config.json
   ```
   - Enables cross-origin uploads from frontend
   - Frontend can directly upload to S3
   - Signed URLs from API authorize access

10. **Verify Frontend URL**
    ```bash
    curl -s ${FRONTEND_URL} | head -20
    ```
    - Checks frontend is accessible
    - Verifies index.html loads
    - Initial validation

**Output:**
- ✅ Frontend deployed to S3
- ✅ Website accessible at S3 endpoint
- ✅ Files cached appropriately

**Website URL:** `http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com`

**Duration:** 3-5 minutes

---

### Job 5: verify-deployment

**Purpose:** Health checks and verification of live services

**Docker Image:** `cimg/base:stable`

**Prerequisites:** deploy-frontend must pass

**Steps:**

1. **Checkout Code**
   - Clones repository

2. **API Health Check**
   ```bash
   bash .circleci/verify_deployment.sh api
   ```
   - Makes HTTP request to API
   - Verifies response status 200
   - Checks the API's `/api/v0/` response

3. **Frontend Availability Check**
   ```bash
   FRONTEND_URL="http://${FRONTEND_BUCKET}.s3-website-${AWS_REGION}.amazonaws.com" \
     bash .circleci/verify_deployment.sh frontend
   ```
   - Verifies frontend is accessible
   - Checks the HTML contains the application root
   - Confirms S3 website hosting works

4. **Print Success Message**
   ```bash
   echo "✅ Deployment verified successfully"
   echo "API: http://udagram-api-env-1.eba-c7epgf35.us-east-1.elasticbeanstalk.com"
   echo "Frontend: http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com"
   ```

**Output:**
- ✅ Both services responding
- ✅ Full deployment successful
- ❌ Verification fails if either service does not respond correctly

**Duration:** 1-2 minutes

---

## 4. Environment Variables

### CircleCI Environment Variables (Encrypted)

These are stored in CircleCI project settings and injected into jobs:

![CircleCI project environment variable names, with values cropped out](screenshots/Environment_variables.png)

| Variable | Value | Purpose |
|----------|-------|---------|
| `AWS_ACCESS_KEY_ID` | IAM user key | AWS authentication |
| `AWS_SECRET_ACCESS_KEY` | IAM user secret | AWS authentication |
| `AWS_REGION` | Your AWS region | AWS region |
| `API_URL` | Your API URL including `/api/v0` | Public frontend configuration |
| `EB_APP_NAME` | Your application name | Beanstalk app name |
| `EB_ENV_NAME` | Your environment name | Beanstalk environment name |
| `AWS_EB_SOURCE_BUCKET` | Your source bucket | Beanstalk source files |
| `AWS_EB_ARCHIVE_BUCKET` | Your archive bucket | Deployment archives |
| `FRONTEND_BUCKET` | Your frontend bucket | Frontend bucket |
| `MEDIA_BUCKET` | Your media bucket | Media storage |
| `POSTGRES_USERNAME`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_HOST` | Your database settings | API database connection |
| `JWT_SECRET` | Strong random secret | API token signing |
| `POSTGRES_SSL_CA`, `URL` | Optional | API TLS certificate path and frontend URL |

### Beanstalk Environment Variables (Runtime)

The `deploy-api` job runs
[configure_api_environment.py](.circleci/configure_api_environment.py), which
passes the database settings, `JWT_SECRET`, `AWS_REGION` and `AWS_BUCKET` from
CircleCI to Elastic Beanstalk with `aws elasticbeanstalk update-environment`.
This is the AWS API equivalent of `eb setenv KEY=VALUE` and runs before the
new application version is deployed.
`MEDIA_BUCKET` becomes `AWS_BUCKET` for the API. AWS access keys authenticate
the CircleCI job; they are not passed to the application. The script puts the
settings in a private temporary file, removes it after the update, and fails
when required settings are missing.

Optional `POSTGRES_SSL_CA` and `URL` settings are updated only when provided;
remove obsolete optional settings in Elastic Beanstalk separately. Configure
`POSTGRES_SSL_CA` when the database requires verified TLS; see
[API configuration](udagram/udagram-api/src/config/README.md).
Restrict access to CircleCI settings and Elastic Beanstalk environment
configuration, and never commit or print secrets.

[CircleCI workflow #27](https://app.circleci.com/pipelines/github/Itc47p/Udacity-Udagram_final/27/workflows/ae42522b-ae79-41f4-bfa4-0b68e40885ab)
shows the API deployment succeeding with this configuration.

---

## 5. Pipeline Configuration File

**Location:** `.circleci/config.yml`

**Key Sections:**

```yaml
version: 2.1

orbs:
  # Shared utilities (optional)

jobs:
  build-and-test:
    # 7-step job definition
  api-node-22:
    # Node 22 compatibility testing
  deploy-api:
    # Beanstalk deployment
  deploy-frontend:
    # S3 deployment
  verify-deployment:
    # Health checks

workflows:
  udagram:
    jobs:
      - build-and-test
      - api-node-22
      - deploy-api:
          requires:
            - build-and-test
            - api-node-22
      - deploy-frontend:
          requires:
            - deploy-api
      - verify-deployment:
          requires:
            - deploy-frontend
      filters:
        branches:
          only:
            - main
```

---

## 6. Error Handling & Rollback

### Build Failures
- **Cause:** Unit tests fail
- **Result:** Workflow stops
- **Status:** ❌ FAILED
- **Action:** Developer fixes code, commits, pushes
- **Rollback:** N/A (old code still running)

### Deploy-API Failures
- **Causes:** 
  - Environment unstable
  - Archive upload fails
  - Health check timeout
- **Result:** Deployment stops
- **Status:** ❌ FAILED
- **Rollback:** Check Elastic Beanstalk and restore a previous version if needed
- **Action:** Check logs, fix issue, redeploy

### Deploy-Frontend Failures
- **Causes:**
  - S3 upload fails
  - Bucket policy issue
  - Insufficient permissions
- **Result:** Only frontend deployment fails
- **Status:** ❌ FAILED
- **Rollback:** Manual (replace S3 files from backup)
- **Action:** Check S3 access, retry

### Verification Failures
- **Cause:** API or frontend verification fails
- **Result:** Workflow fails
- **Status:** ❌ FAILED
- **Action:** Check deployment logs and service availability

---

## 7. Notifications

### Success
- ✅ All 5 jobs pass
- CircleCI UI shows green checkmarks
- Deployment complete notification

### Failure
- ❌ Any job fails
- CircleCI UI shows red X
- Email notification to developer
- Slack notification (if configured)

---

## 8. Deployment Frequency

- **Trigger:** Every push to `main` branch
- **Frequency:** As often as developers commit
- **Typical:** 1-10 times per day
- **Lead Time:** ~20 minutes from push to live

---

## 9. Pipeline Metrics

| Metric | Typical Value |
|--------|---------------|
| Total Duration | 15-25 minutes |
| build-and-test | 5-10 minutes |
| api-node-22 | 3-5 minutes |
| deploy-api | 5-10 minutes |
| deploy-frontend | 3-5 minutes |
| verify-deployment | 1-2 minutes |
| Success Rate | 95%+ |

---

## 10. Monitoring & Maintenance

### Pipeline Health
- Check CircleCI project dashboard weekly
- Monitor success rate
- Review failed builds

### Common Issues
1. **Timeout Errors:** Increase wait times
2. **Permission Errors:** Verify IAM policies
3. **Build Failures:** Update dependencies
4. **Deployment Stuck:** Check AWS service limits

### Best Practices
- Keep main branch green
- Write tests for all features
- Use feature branches before main
- Review deployment logs after each push
- Monitor live application after deployment

---

**Last Updated:** 2026-12-11  
**Version:** 1.0  
**Status:** ✅ Production - 95%+ success rate
