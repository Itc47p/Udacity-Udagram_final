# Udagram System Architecture

Comprehensive documentation of the Udagram deployment architecture, components, and design decisions.

## System Overview

Udagram is a full-stack photo-sharing social media application deployed on AWS with automated CI/CD.

```
┌─────────────────────────────────────────────────────────────────┐
│                      Client Layer                                │
│                  (Browser - Angular 8)                           │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS
              ┌─────────────┴──────────────┐
              │                            │
        ┌─────▼────────┐           ┌──────▼─────┐
        │   S3 Static  │           │  API       │
        │   Website    │           │  Gateway   │
        │  (Frontend)  │           │  (Beanstalk)
        └──────────────┘           └──────┬─────┘
                                          │
                                    ┌─────▼──────┐
                                    │  Node.js   │
                                    │   Express  │
                                    │   API      │
                                    └─────┬──────┘
                                          │
                    ┌─────────────────────┼─────────────────────┐
                    │                     │                     │
                ┌───▼──────┐         ┌───▼──────┐        ┌────▼───┐
                │PostgreSQL│         │   S3     │        │  JWT   │
                │  RDS     │         │  Media   │        │ Secret │
                │ Database │         │  Bucket  │        │ Config │
                └──────────┘         └──────────┘        └────────┘
```

## Architecture Components

### 1. Frontend (Client Layer)

**Technology:** Angular 8 + Ionic

**Hosting:** AWS S3 static website

**Features:**
- User authentication (JWT tokens)
- Photo upload interface
- Feed display with infinite scroll
- User profile management

**Deployment:**
- Compiled to static HTML/CSS/JS
- Uploaded to S3 bucket with public read access
- Served via S3 static website endpoint
- CloudFront could be added for CDN

**Configuration:**
- API URL injected at build time via `window.udagramConfig`
- Stored in `www/assets/runtime-config.js`
- Allows API endpoint to be changed without rebuilding

### 2. API Server (Application Layer)

**Technology:** Node.js 22 + Express + TypeScript

**Hosting:** AWS Elastic Beanstalk

**Components:**
- RESTful API endpoints
- Authentication (JWT verification)
- Photo upload handlers
- Database queries via Sequelize ORM

**Key Endpoints:**
- `POST /api/v0/users/auth/login` - User login
- `POST /api/v0/users` - User registration
- `GET /api/v0/feed` - Get feed posts
- `POST /api/v0/feed` - Create new post
- `GET /api/v0/users/{id}/photos` - Get user photos

**Security:**
- JWT token validation on protected endpoints
- CORS enabled for frontend origin
- Signed URLs for S3 access
- Environment variables for secrets

### 3. Database (Data Layer)

**Technology:** PostgreSQL via AWS RDS

**Instance:** `udagram-db` (t3.micro)

**Endpoint:** `udagram-db.csyarh2eotm9.us-east-1.rds.amazonaws.com:5432`

**Configuration:**
- Private subnet (no public access)
- Security group allows Beanstalk only
- Environment variable: `POSTGRES_HOST=udagram-db.csyarh2eotm9.us-east-1.rds.amazonaws.com`
- Automated backups
- Multi-AZ for high availability (optional)

**Tables:**
- `users` - User accounts and authentication
- `feed` - Photo posts
- `feed_item` - User feed items

### 4. Storage (Media)

**Technology:** AWS S3

**Buckets:**

**Frontend Bucket:** `udagram-frontend-chris-harrington`
- Purpose: Static website hosting for Angular app
- Hosted as: http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com
- Static website hosting: ✅ Enabled
- Index document: index.html (SPA routing)
- Error document: index.html (SPA routing)
- Public read access: ✅ Enabled via bucket policy
- Cache control via S3 headers:
  - index.html: No cache (max-age=0)
  - Assets (JS/CSS): 1 year cache (hash-based filenames)

**Media Bucket:** `udagram-media-ch`
- Purpose: User photo storage
- Private (no public access)
- Signed URLs for temporary access
- CORS enabled for frontend uploads
- S3 lifecycle policies for cleanup

### 5. CI/CD Pipeline

**Technology:** CircleCI

**Trigger:** Push to `main` branch (automatically deploys on git push)

**Status:** ✅ All 5 jobs passing

**Jobs:**

1. **build-and-test**
   - Installs dependencies
   - Runs unit tests
   - Builds API and frontend
   - Duration: ~5-10 minutes

2. **api-node-22**
   - Node 22 compatibility check
   - Ensures API works with newer Node
   - Duration: ~3-5 minutes

3. **deploy-api**
   - Creates API archive with built Node.js code
   - Uploads archive to S3 (`udagram-deployments` bucket)
   - Creates Beanstalk application version
   - Updates Beanstalk environment with new version
   - Waits for environment to reach "Ready" state before update
   - Monitors health checks
   - Duration: ~5-10 minutes

4. **deploy-frontend**
   - Builds Angular app with API_URL injected at build time
   - Creates S3 bucket if needed (or uses existing)
   - Enables static website hosting on S3 bucket
   - Sets public read access on bucket
   - Uploads all static files to S3
   - Sets cache headers (no-cache for index.html, 1-year for assets)
   - Configures CORS on media bucket for uploads
   - Duration: ~3-5 minutes

5. **verify-deployment**
   - API health check
   - Frontend availability check
   - Duration: ~1-2 minutes

## Data Flow

### User Registration Flow

```
1. User enters email/password in frontend
   ↓
2. Frontend sends POST /api/v0/users to API
   ↓
3. API validates input, hashes password
   ↓
4. API stores user in PostgreSQL
   ↓
5. API returns JWT token
   ↓
6. Frontend stores token in localStorage
   ↓
7. User is logged in
```

### Photo Upload Flow

```
1. User selects photo in frontend
   ↓
2. Frontend requests signed URL from API
   ↓
3. API generates AWS S3 signed URL (PUT)
   ↓
4. API returns signed URL to frontend
   ↓
5. Frontend uploads photo directly to S3
   ↓
6. Frontend sends post data (photo key, caption) to API
   ↓
7. API stores post in PostgreSQL
   ↓
8. API adds post to user's feed
   ↓
9. Frontend refreshes feed
   ↓
10. API retrieves signed URLs for photos
    ↓
11. Frontend displays photos with signed URLs
```

## Deployment Architecture

### Local Development

```
Developer
   ↓
Git Repository (develop_harrington branch)
   ↓
Runs tests locally
   ↓
Commits and pushes
```

### CI/CD Pipeline

```
GitHub Push Event
   ↓
CircleCI Webhook Triggered
   ↓
Checkout code
   ↓
Run Tests (build-and-test, api-node-22)
   ↓ (if pass)
Build API archive
   ↓
Upload to S3
   ↓
Deploy to Beanstalk
   ↓ (if deploy success)
Build Frontend
   ↓
Upload to S3
   ↓
Configure CORS
   ↓ (if deploy success)
Run Verification Tests
   ↓
Deployment Complete ✅
```

## Security Architecture

### Authentication

**JWT (JSON Web Tokens)**
- Issued on login/registration
- Stored in browser localStorage
- Sent in Authorization header on API requests
- Verified by API middleware
- Secret key stored in Beanstalk environment

**Password Security**
- Hashed with bcryptjs (salt rounds: 10)
- Never stored in plain text
- Never transmitted over HTTP

### Authorization

**Protected Endpoints**
- Require valid JWT token
- API middleware checks token signature
- Returns 401 Unauthorized if invalid
- Returns 403 Forbidden if user lacks permissions

### Network Security

**Security Groups**
- Beanstalk: Public access to HTTP/HTTPS
- RDS: Private, only Beanstalk security group allowed
- S3: Public read (frontend), private (media)

**Credentials Management**
- Never hardcoded in code or config files
- Stored in Beanstalk environment variables
- CircleCI uses encrypted environment variables
- AWS SDK auto-discovers from environment

**S3 Access**
- Frontend bucket: Public read policy
- Media bucket: Private, signed URLs for access
- API uses IAM role for S3 access
- Signed URLs expire (default: 1 hour)

## Performance Considerations

### Frontend Performance

**Optimization Strategies:**
- Static site hosting reduces latency
- S3 is globally distributed
- Add CloudFront CDN for faster delivery
- Gzip compression on assets
- Image optimization

**Caching:**
- index.html: No cache (every request)
- Assets: Aggressive caching (1 year)
- API responses: Cache-Control headers

### API Performance

**Optimization Strategies:**
- Connection pooling for PostgreSQL
- Pagination for feed queries
- Index on frequently queried columns
- Compress API responses with gzip
- Consider adding Redis cache layer

**Scaling:**
- Beanstalk auto-scales horizontally
- Load balancer distributes traffic
- RDS read replicas for scaling reads
- Configure scaling policies based on CPU/memory

## High Availability

**Current State:**
- Single API instance (can go down)
- Single database (can go down)
- Single frontend bucket (highly available via S3)

**Future Improvements:**
- Beanstalk auto-scaling (multiple instances)
- RDS Multi-AZ (automatic failover)
- Route53 health checks
- CloudFront for frontend CDN
- Database read replicas

## Cost Optimization

**Current Costs (Monthly Estimate):**
- Beanstalk: $10-50 (t3.micro, 1 instance)
- RDS: $20-50 (t3.micro, storage)
- S3: <$10 (storage + transfer)
- **Total: ~$40-100/month**

**Cost Reduction Strategies:**
1. Use free tier resources while eligible
2. Auto-scale to 0 instances when not in use
3. Use smaller instance types
4. Enable S3 lifecycle policies
5. Monitor CloudWatch metrics for waste

## Technology Choices

### Why These Technologies?

**Angular 8 + Ionic:**
- Cross-platform (web, iOS, Android)
- Rich component library
- Strong typing (TypeScript)
- Large community support

**Node.js + Express:**
- JavaScript full-stack
- Lightweight and fast
- Rich npm ecosystem
- Good performance

**PostgreSQL:**
- Reliable and mature
- ACID compliance
- JSON support for flexible data
- Full-text search capability

**AWS Ecosystem:**
- Managed services reduce ops burden
- Pay-as-you-go pricing
- Global infrastructure
- Tight integration between services

**CircleCI:**
- Simple YAML configuration
- Good GitHub integration
- Free tier available
- Good logging and debugging

---

**Last Updated:** 2026-12-11  
**Version:** 1.1 - Updated for production deployment

## Current Deployment Status

### ✅ Live Services
- **API:** http://udagram-api-env-1.eba-c7epgf35.us-east-1.elasticbeanstalk.com (Status: 200 OK)
- **Frontend:** http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com (Status: 200 OK)
- **Database:** Connected and operational

### ✅ CI/CD Pipeline
- **Trigger Branch:** main
- **Status:** All 5 jobs passing
- **Environment Variables:** 10 configured and active
  - AWS credentials (IAM user: circleci-deploy)
  - Database credentials
  - S3 bucket references
  - API configuration

### ✅ Key Production Fixes
1. S3 static website hosting automatically enabled in deploy step
2. RDS endpoint updated to full FQDN for Beanstalk connectivity
3. Environment readiness check added before Beanstalk updates
4. Public access enabled on frontend bucket with proper bucket policy
