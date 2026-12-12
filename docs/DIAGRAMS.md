# Architecture Diagram

## Current Infrastructure Diagram

```mermaid
flowchart LR
    user[User browser] -->|Loads static site| frontend[S3 frontend bucket]
    frontend -->|API_URL requests| api[Elastic Beanstalk API]
    frontend -->|Signed image requests| media[S3 media bucket]
    api -->|PostgreSQL connection| database[(RDS PostgreSQL)]
    api -->|Instance role access| media
    circleci[CircleCI] -->|Encrypted runtime settings| api
    circleci -->|Deploys static build| frontend
```

## Current Pipeline Diagram

```mermaid
flowchart TD
    push[Push to GitHub] --> tests[build-and-test]
    push --> node22[api-node-22]
    tests -->|Both must pass on main| deployApi[deploy-api]
    node22 -->|Both must pass on main| deployApi
    deployApi --> runtime[Apply CircleCI runtime settings to Beanstalk]
    runtime --> apiVersion[Deploy API version and verify API]
    apiVersion --> deployFrontend[Deploy frontend to S3 and configure CORS]
    deployFrontend --> verify[Verify frontend and API]
    tests -. Other branches: no deployment .-> done[Build and test only]
```

The infrastructure and pipeline diagrams above describe the current
CircleCI workflow. Older reference diagrams below are retained for context.

## System Infrastructure Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        AWS CLOUD INFRASTRUCTURE                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                     FRONTEND (S3)                        │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │  Bucket: udagram-frontend-chris-harrington             │   │
│  │  - Static website hosting enabled                       │   │
│  │  - Public read access configured                        │   │
│  │  - Files: index.html, assets, CSS, JS                  │   │
│  │  - Communicates with API via API_URL                   │   │
│  │  - Makes requests to Media bucket for images           │   │
│  └────────────────────────┬─────────────────────────────────┘   │
│                           │ HTTP/HTTPS                           │
│                           ▼                                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    API (Elastic Beanstalk)              │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │  Application: udagram-api                              │   │
│  │  Environment: udagram-api-env-1                        │   │
│  │  - Node.js runtime (Node 22)                           │   │
│  │  - Express.js REST API                                 │   │
│  │  - Endpoints: /api/v0/health, /api/v0/users, etc      │   │
│  │  - Connects to RDS for data persistence                │   │
│  │  - Generates signed URLs for S3 media access           │   │
│  └────────────────────────┬─────────────────────────────────┘   │
│                           │ TCP 5432                             │
│                           ▼                                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              DATABASE (RDS PostgreSQL)                  │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │  Database: udagram-db                                  │   │
│  │  - PostgreSQL relational database                       │   │
│  │  - Stores: users, feeds, posts, images                │   │
│  │  - Multi-AZ backup enabled                             │   │
│  │  - Secure VPC network isolation                        │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │          MEDIA STORAGE (S3 Media Bucket)               │   │
│  ├──────────────────────────────────────────────────────────┤   │
│  │  Bucket: udagram-media-ch                              │   │
│  │  - Stores user-uploaded images                         │   │
│  │  - CORS configured for frontend access                 │   │
│  │  - Presigned URLs for secure access control            │   │
│  │  - Versioning and lifecycle policies enabled           │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## CI/CD Pipeline Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    GITHUB PUSH TO MAIN BRANCH                   │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│               CircleCI Webhook Triggered                        │
└────────────────────────────┬────────────────────────────────────┘
                             │
                ┌────────────┴────────────┐
                ▼                         ▼
     ┌──────────────────────┐   ┌──────────────────────┐
     │   BUILD-AND-TEST     │   │    API-NODE-22       │
     ├──────────────────────┤   ├──────────────────────┤
     │ ✓ Install API deps   │   │ ✓ Run with Node 22   │
     │ ✓ Install UI deps    │   │ ✓ Verify compat      │
     │ ✓ Run API tests      │   │                      │
     │ ✓ Run UI tests       │   └──────────────────────┘
     │ ✓ Build API          │           ▲
     │ ✓ Build Frontend     │           │
     │ ✓ Save artifacts     │           │
     └──────────┬───────────┘           │
                │                       │
                └───────────┬───────────┘
                            │
                            ▼
                   ┌─────────────────────┐
                   │    DEPLOY-API       │
                   ├─────────────────────┤
                   │ ✓ Create archive    │
                   │ ✓ Upload to S3      │
                   │ ✓ Create version    │
                   │ ✓ Update env        │
                   │ ✓ Health checks     │
                   └────────┬────────────┘
                            │
                            ▼
                   ┌─────────────────────┐
                   │  DEPLOY-FRONTEND    │
                   ├─────────────────────┤
                   │ ✓ Build with API_URL│
                   │ ✓ Upload to S3      │
                   │ ✓ Configure CORS    │
                   │ ✓ Verify frontend   │
                   └────────┬────────────┘
                            │
                            ▼
                   ┌─────────────────────┐
                   │  VERIFY-DEPLOYMENT  │
                   ├─────────────────────┤
                   │ ✓ Check API health  │
                   │ ✓ Check frontend    │
                   │ ✓ Display summary   │
                   └────────┬────────────┘
                            │
                            ▼
              ✅ DEPLOYMENT COMPLETE ✅
              App is live and accessible
```

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER BROWSER                                 │
└────────────────────────────┬────────────────────────────────────┘
                             │
                HTTP Request │ HTTP Response
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                   FRONTEND (S3)                                 │
│  - Loads HTML/CSS/JS from S3                                   │
│  - Makes API calls to Beanstalk                                │
│  - Requests images from Media bucket                           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                 ┌───────────┴───────────┐
                 │                       │
        API Call │                       │ Image Request
                 ▼                       ▼
     ┌──────────────────────┐  ┌──────────────────────┐
     │   ELASTIC BEANSTALK  │  │   MEDIA S3 BUCKET    │
     │   (REST API)         │  │   (Images)           │
     │                      │  │                      │
     │ GET  /api/v0/feeds   │  │ Signed URLs for      │
     │ POST /api/v0/users   │  │ secure access        │
     │ GET  /api/v0/health  │  │                      │
     └──────────┬───────────┘  └──────────────────────┘
                │
       Query    │  SQL Response
       SQL      │
                ▼
     ┌──────────────────────┐
     │   RDS PostgreSQL     │
     │   (Database)         │
     │                      │
     │ Tables:              │
     │ - users              │
     │ - feeds              │
     │ - posts              │
     │ - images             │
     └──────────────────────┘
```

---

## Deployment Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                       GITHUB REPOSITORY                           │
│  - Source code (API & Frontend)                                   │
│  - .circleci/config.yml (Pipeline definition)                     │
│  - Documentation (DEPLOYMENT.md, etc)                             │
└──────────────────────┬─────────────────────────────────────────────┘
                       │ Push to main
                       ▼
┌────────────────────────────────────────────────────────────────────┐
│                        CIRCLECI                                    │
│  - Receives webhook notification                                  │
│  - Checks out code                                                │
│  - Loads environment variables from project settings              │
│  - Runs jobs in dependency order                                  │
│  - Logs output for each step                                      │
└──────────────────────┬─────────────────────────────────────────────┘
                       │
                       ├─────────────────────────────────┐
                       ▼                                 ▼
        ┌──────────────────────┐         ┌──────────────────────┐
        │   BUILD ARTIFACTS    │         │  TEST RESULTS        │
        ├──────────────────────┤         ├──────────────────────┤
        │ - API archive (.zip) │         │ - API tests: PASS ✅ │
        │ - Frontend (www/)    │         │ - UI tests: PASS ✅  │
        │ - Stored in workspace│         │ - Node 22: PASS ✅   │
        └──────────────────────┘         └──────────────────────┘
                       │
                       ├──────────────────────────────────┐
                       ▼                                  ▼
        ┌──────────────────────┐         ┌──────────────────────┐
        │  UPLOAD TO S3        │         │  CREATE EB VERSION   │
        ├──────────────────────┤         ├──────────────────────┤
        │ Archive.zip:         │         │ - Version label      │
        │   → deployment bucket│         │ - Points to S3       │
        │                      │         │ - Stored in app      │
        │ Frontend files:      │         │                      │
        │   → frontend bucket  │         │                      │
        └──────────────────────┘         └──────────────────────┘
                       │
                       └──────────────────────────────────┐
                                                          ▼
                                       ┌──────────────────────────┐
                                       │   UPDATE ENVIRONMENT     │
                                       ├──────────────────────────┤
                                       │ - Set new version        │
                                       │ - Deploy to instances    │
                                       │ - Wait for health checks │
                                       │ - API goes live ✅       │
                                       └──────────────────────────┘
                                                          │
                                                          ▼
                                       ┌──────────────────────────┐
                                       │   BOTH LIVE & RUNNING    │
                                       ├──────────────────────────┤
                                       │ ✅ API: healthy          │
                                       │ ✅ Frontend: accessible  │
                                       │ ✅ Database: connected   │
                                       │ ✅ Media: CORS ready     │
                                       └──────────────────────────┘
```

---

## AWS Service Communication

```
                    USERS (Browser)
                           │
                           │ HTTP/HTTPS
                           ▼
            ┌───────────────────────────────┐
            │   CloudFront / Direct S3      │
            │   (Frontend Distribution)      │
            └───────────────────┬───────────┘
                                │
                    API Calls & Media Requests
                                │
                ┌───────────────┴───────────────┐
                ▼                               ▼
    ┌──────────────────────┐       ┌──────────────────────┐
    │  ELASTIC BEANSTALK   │       │   S3 MEDIA BUCKET    │
    │  (REST API Server)   │       │  (Presigned URLs)    │
    │                      │       │                      │
    │  - Receives requests │       │  - Returns images    │
    │  - Processes logic   │       │  - 1-hour expiry     │
    │  - Queries database  │       │  - CORS enabled      │
    │  - Returns JSON      │       │                      │
    └──────────┬───────────┘       └──────────────────────┘
               │
               │ SQL Queries
               │
               ▼
    ┌──────────────────────┐
    │  RDS POSTGRESQL      │
    │  (Database)          │
    │                      │
    │  - User data         │
    │  - Feed content      │
    │  - Image references  │
    │  - Persistent store  │
    └──────────────────────┘
```

---

## AWS Service Dependencies

```
Elastic Beanstalk Environment: udagram-api-env-1
├── EC2 Instances
│   ├── Runs: Node.js runtime
│   ├── Loads: Deployed code from S3
│   └── Connects to: RDS
│
├── Elastic Load Balancer (ALB)
│   ├── Routes traffic to EC2 instances
│   ├── Performs health checks
│   └── Exposes: HTTP/HTTPS endpoint
│
├── Auto Scaling Group
│   ├── Scales instances based on load
│   ├── Min: 1 instance
│   └── Max: Configured for production
│
└── Environment Configuration
    ├── Node.js platform
    ├── Environment variables
    └── Health check configuration

RDS PostgreSQL: udagram-db
├── Multi-AZ deployment
├── Automated backups
├── Encryption at rest
└── VPC isolation

S3 Buckets
├── Frontend Bucket: udagram-frontend-chris-harrington
│   ├── Static website hosting enabled
│   ├── Index document: index.html
│   └── Public read access
├── Media Bucket: udagram-media-ch
│   ├── CORS configuration
│   ├── Versioning enabled
│   └── Presigned URL expiry: 1 hour
└── Deployment Bucket: udagram-deployments
    └── Stores API archives for deployment
```

---

## Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     SECURITY LAYERS                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─ GitHub                                                       │
│  │  └─ Repository access control                               │
│  │     └─ Branch protection (main branch)                      │
│  │                                                               │
│  ┌─ CircleCI                                                    │
│  │  └─ Environment variables (encrypted)                       │
│  │     ├─ AWS credentials (IAM user, not root)                 │
│  │     ├─ Region and resource identifiers                      │
│  │     └─ No secrets in code or logs                           │
│  │                                                               │
│  ┌─ AWS IAM                                                     │
│  │  └─ Least-privilege permissions                             │
│  │     ├─ Elastic Beanstalk deployment                         │
│  │     ├─ S3 bucket read/write                                 │
│  │     └─ No wildcard permissions                              │
│  │                                                               │
│  ┌─ AWS VPC                                                     │
│  │  └─ Network isolation                                       │
│  │     ├─ RDS in private subnet                                │
│  │     ├─ Elastic Beanstalk with security groups               │
│  │     └─ Restricted inbound/outbound rules                    │
│  │                                                               │
│  ┌─ S3 Access Control                                           │
│  │  └─ Bucket policies                                         │
│  │     ├─ Frontend bucket: Public read (index.html)            │
│  │     ├─ Media bucket: Private (presigned URLs)               │
│  │     └─ CORS: Limited to frontend domain                     │
│  │                                                               │
│  ┌─ Data Encryption                                             │
│  │  └─ In Transit: HTTPS/TLS                                   │
│  │  └─ At Rest: RDS encryption, S3 encryption                  │
│  │                                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Scaling and Performance

```
┌─────────────────────────────────────────────────────────────────┐
│                    PERFORMANCE ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Frontend (S3 Static)                                           │
│  ├─ CloudFront CDN (optional, can be added)                    │
│  ├─ Edge caching: 3000 seconds (CORS preflight)                │
│  ├─ Instant availability                                        │
│  └─ Minimal latency                                             │
│                                                                   │
│  API (Elastic Beanstalk)                                        │
│  ├─ Horizontal scaling (auto-scaling group)                    │
│  ├─ Load balancer (ALB) distributes traffic                    │
│  ├─ Health checks every 10 seconds                             │
│  ├─ Automatic replacement of unhealthy instances               │
│  └─ Deployment: Blue-green for zero downtime                   │
│                                                                   │
│  Database (RDS)                                                 │
│  ├─ Connection pooling (via application)                       │
│  ├─ Query optimization (indexes)                               │
│  ├─ Replication to standby instance                            │
│  ├─ Automatic failover on outage                               │
│  └─ Read replicas (optional for scaling)                       │
│                                                                   │
│  Media Storage (S3)                                             │
│  ├─ Unlimited scalability                                       │
│  ├─ CloudFront for caching (optional)                          │
│  ├─ Direct S3 access or presigned URLs                         │
│  └─ Multi-region backup (optional)                             │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Disaster Recovery & Backup

```
┌─────────────────────────────────────────────────────────────────┐
│                      BACKUP STRATEGY                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  RDS Database                                                   │
│  ├─ Automated daily backups (retention: configurable)          │
│  ├─ Multi-AZ backup (standby instance)                         │
│  ├─ Point-in-time recovery available                           │
│  ├─ Snapshots: Manual or automated                             │
│  └─ Restore: Can create new DB instance from backup            │
│                                                                   │
│  Frontend (S3)                                                  │
│  ├─ Version control in git                                     │
│  ├─ Rebuild at any time from code                              │
│  ├─ S3 versioning (optional): Old versions retained            │
│  └─ Deployment: Can rollback by pushing old version            │
│                                                                   │
│  API (Elastic Beanstalk)                                        │
│  ├─ Code stored in S3 (application versions)                   │
│  ├─ Rollback: Deploy previous version label                    │
│  ├─ Blue-green deployment: Safe update strategy                │
│  └─ Environment clone: Create from existing                    │
│                                                                   │
│  Media Files (S3)                                               │
│  ├─ Versioning enabled: Keep old versions                      │
│  ├─ Lifecycle policies: Archive old versions                   │
│  ├─ Cross-region replication (optional)                        │
│  └─ Restore: Recover deleted objects from trash                │
│                                                                   │
│  CircleCI Configuration                                         │
│  ├─ Stored in git (.circleci/config.yml)                       │
│  ├─ Build history: Last 90 days (CircleCI retains)             │
│  └─ Environment variables: Backed up in CircleCI               │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

