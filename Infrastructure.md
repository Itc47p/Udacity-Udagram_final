# AWS Infrastructure Documentation

For the current infrastructure overview, see [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md).
The details below are a historical deployment reference and may have changed.

This document defines all the AWS infrastructure used in the Udagram CI/CD deployment project.

---

## Infrastructure Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     AWS Account (352413235820)                   │
│                          us-east-1 Region                        │
└─────────────────────────────────────────────────────────────────┘
                                  │
                ┌─────────────────┼─────────────────┐
                │                 │                 │
            ┌───▼────┐      ┌────▼────┐      ┌───▼─────┐
            │   EC2   │      │   RDS   │      │    S3   │
            │(Beanstalk)      │ (Database)      │ (Storage) │
            └────────┘      └─────────┘      └─────────┘
```

---

## 1. Elastic Beanstalk (Application Hosting)

### Environment Details
- **Application Name:** `udagram-api`
- **Environment Name:** `Udagram-api-env-1`
- **Environment URL:** `udagram-api-env-1.eba-c7epgf35.us-east-1.elasticbeanstalk.com`
- **Region:** us-east-1
- **Platform:** 64bit Amazon Linux 2023 v6.12.6 running Node.js 22
- **Instance Type:** t3.micro (single instance, can be auto-scaled)
- **Status:** Ready

### Environment Configuration
```
Environment Name:        Udagram-api-env-1
Application:             udagram-api
Solution Stack:          64bit Amazon Linux 2023 v6.12.6 running Node.js 22
Tier:                    WebServer Standard
Load Balancer Type:      Classic
Availability Zones:      us-east-1a
Auto Scaling Group:      1-1 instances (can be configured for scaling)
```

### Environment Variables Configured
- `AWS_BUCKET` - Media bucket for photo storage
- `AWS_REGION` - AWS region (us-east-1)
- `JWT_SECRET` - Secret key for JWT token signing
- `POSTGRES_DB` - Database name (udagram)
- `POSTGRES_HOST` - RDS endpoint (udagram-db.csyarh2eotm9.us-east-1.rds.amazonaws.com)
- `POSTGRES_PASSWORD` - Database password
- `POSTGRES_SSL_CA` - SSL certificate for secure connection
- `POSTGRES_USERNAME` - Database user (postgres)

### Security Groups
- **Name:** awseb-udagram-api-env-1-sg
- **Inbound Rules:**
  - HTTP (80) from 0.0.0.0/0
  - HTTPS (443) from 0.0.0.0/0
  - Ephemeral ports from RDS security group
- **Outbound Rules:** All traffic allowed

### Health Checks
- Beanstalk monitors environment health
- Failed deployments are automatically rolled back
- CloudWatch metrics track CPU, memory, network

---

## 2. RDS PostgreSQL Database

### Database Instance Details
- **DB Instance Identifier:** `udagram-db`
- **Engine:** PostgreSQL 15
- **Instance Class:** db.t3.micro
- **Storage:** 20 GB General Purpose (gp2)
- **Region:** us-east-1
- **Multi-AZ:** Disabled (can enable for high availability)
- **Status:** Available
- **Endpoint:** `udagram-db.csyarh2eotm9.us-east-1.rds.amazonaws.com`
- **Port:** 5432

### Database Configuration
```
Master Username:    postgres
Database Name:      udagram
Parameter Group:    default.postgres15
Port:               5432
Publicly Accessible: No (private, Beanstalk only)
Backup Retention:   7 days
```

### Backup & Maintenance
- **Automated Backups:** Enabled (7-day retention)
- **Backup Window:** 03:00-04:00 UTC daily
- **Maintenance Window:** Sun 04:00-05:00 UTC
- **Final Snapshot:** Skipped on deletion

### Security
- **VPC Security Group:** Allows only Beanstalk instance access
- **Network:** Private subnet (no public IP)
- **Encryption at Rest:** Disabled (can enable for production)
- **Encryption in Transit:** SSL/TLS enabled
- **Certificate:** us-east-1-bundle.pem

### Database Tables
1. `users` - User accounts and authentication
   - Columns: id, createdAt, updatedAt, email, password, name
   
2. `feed` - Photo posts
   - Columns: id, createdAt, updatedAt, caption, url, userId
   
3. Database indexes on frequently queried columns (userId, createdAt)

---

## 3. Amazon S3 (Storage)

### S3 Bucket 1: Frontend Website Hosting

**Bucket Name:** `udagram-frontend-chris-harrington`

**Purpose:** Static website hosting for Angular frontend

**Configuration:**
```
Bucket Versioning:        Disabled
Server-side Encryption:   Enabled (SSE-S3)
Public Access:            Enabled (BlockPublicAcls: false)
Static Website Hosting:   Enabled
  - Index Document:       index.html
  - Error Document:       index.html
```

**Website Endpoint:** `http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com`

**Bucket Policy:** Public read access on all objects
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::udagram-frontend-chris-harrington/*"
    }
  ]
}
```

**Objects:** ~100-200 static files
- index.html
- main.js, polyfills.js, runtime.js (Angular bundles)
- styles.css (compiled CSS)
- assets/icons, images, fonts
- assets/runtime-config.js (API configuration)

**Lifecycle Policies:** None (static files don't expire)

**Cache Control:**
- index.html: `max-age=0, no-cache, no-store, must-revalidate`
- Assets: `max-age=31536000` (1 year, hash-based filenames)

---

### S3 Bucket 2: Deployment Artifacts

**Bucket Name:** `udagram-deployments`

**Purpose:** Store API deployment archives

**Configuration:**
```
Bucket Versioning:        Disabled
Server-side Encryption:   Enabled (SSE-S3)
Public Access:            Blocked
```

**Contents:** 
- API archive files (Archive-{timestamp}.zip)
- Each archive contains: compiled Node.js code, node_modules, Procfile
- Size per archive: ~50-100 MB

**Lifecycle Policies:**
- Delete objects older than 30 days (keep space optimized)

---

### S3 Bucket 3: User Media Storage

**Bucket Name:** `udagram-media-ch`

**Purpose:** Store user-uploaded photos

**Configuration:**
```
Bucket Versioning:        Disabled
Server-side Encryption:   Enabled (SSE-S3)
Public Access:            Blocked
```

**CORS Configuration:**
```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://udagram-frontend-chris-harrington.s3-website-us-east-1.amazonaws.com"],
      "AllowedMethods": ["GET", "PUT", "POST"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

**Access Control:**
- Private (no public read)
- Accessed via signed URLs (1-hour expiration)
- API generates signed URLs for frontend

**Lifecycle Policies:**
- Delete incomplete multipart uploads after 7 days

---

## 4. IAM (Identity & Access Management)

### IAM User: circleci-deploy

**Purpose:** CircleCI automation access to AWS resources

**User ARN:** `arn:aws:iam::352413235820:user/circleci-deploy`

**Attached Policies:**
1. `AdministratorAccess-AWSElasticBeanstalk`
   - Allows full Elastic Beanstalk management
   - Create/update/delete environments, applications, versions
   
2. `AmazonS3FullAccess`
   - Allows full S3 access
   - Create/delete buckets, upload/download objects, configure buckets

**Access Keys:**
- Generated for CircleCI use
- Stored as CircleCI environment variables (encrypted)
- Credentials are rotated regularly

**Permissions Summary:**
```
✓ elasticbeanstalk:*
✓ s3:*
✓ cloudformation:* (required by Beanstalk)
✓ ec2:* (required by Beanstalk)
✗ iam:* (not allowed for security)
✗ rds:* (database credentials in environment variables only)
```

---

## 5. CloudWatch (Monitoring)

### Logs
- **Beanstalk Application Logs:** Stored in CloudWatch Logs
- **Log Group:** `/aws/elasticbeanstalk/udagram-api/var/log/eb-engine.log`
- **Retention:** 7 days

### Metrics
- CPU Utilization
- Network In/Out
- Disk Space
- Application Response Time

### Alarms (Optional)
- Could be configured to alert on:
  - CPU > 80%
  - Memory > 85%
  - Deployment failures
  - Database connection failures

---

## 6. VPC & Networking

### VPC
- **Default VPC** in us-east-1
- **Availability Zones:** us-east-1a, us-east-1b, us-east-1c

### Subnets
- **Public Subnets:** Beanstalk instances (can access internet)
- **Private Subnets:** RDS database (no internet access)

### Route Tables
- **Public Route:** 0.0.0.0/0 → Internet Gateway
- **Private Route:** Only internal VPC traffic

### Internet Gateway
- Enables Beanstalk to access internet (AWS SDK calls, npm packages)
- Enables users to access Beanstalk endpoints

### NAT Gateway
- Not used (Beanstalk in public subnet)

---

## Infrastructure Costs

| Service | Instance Type | Estimated Cost |
|---------|---------------|-----------------|
| Elastic Beanstalk | t3.micro | $10-20/month |
| RDS Database | t3.micro | $20-30/month |
| S3 Storage | 50 GB | $5-10/month |
| Data Transfer | Outbound | <$5/month |
| **TOTAL** | | **$40-100/month** |

**Free Tier Eligible:**
- Elastic Beanstalk: First 750 hours/month of t3.micro (free for 12 months)
- RDS: 750 hours/month of db.t3.micro (free for 12 months)
- S3: 5 GB free storage

---

## Infrastructure Deployment Flow

```
1. Create IAM User (circleci-deploy)
   ↓
2. Create RDS Database (udagram-db)
   ↓
3. Create Elastic Beanstalk Application (udagram-api)
   ↓
4. Create Elastic Beanstalk Environment (Udagram-api-env-1)
   ↓
5. Configure Environment Variables in Beanstalk
   ↓
6. Create S3 Buckets (frontend, deployments, media)
   ↓
7. Configure S3 Bucket Policies and Website Hosting
   ↓
8. Add CircleCI Environment Variables
   ↓
9. Push code to main branch
   ↓
10. CircleCI builds and deploys automatically
   ↓
11. Applications live and accessible
```

---

## Disaster Recovery

### Backup Strategy
- **Database Backups:** Automated daily snapshots
- **Frontend Code:** Version controlled in GitHub
- **API Code:** Version controlled in GitHub
- **Deployment Archives:** Stored in S3 (keep last 5 versions)

### Recovery Procedures
1. **Database Failure:** Restore from RDS snapshot
2. **Beanstalk Failure:** Redeploy latest version from S3
3. **S3 Frontend Failure:** Redeploy from GitHub via CircleCI
4. **Complete Disaster:** Use IaC approach to recreate infrastructure

---

## Infrastructure as Code

The infrastructure is managed through:
1. **CircleCI config.yml** - Deployment automation
2. **AWS CLI scripts** - Infrastructure provisioning
3. **Environment variables** - Configuration management
4. **Terraform** (optional future) - Full IaC

---

**Last Updated:** 2026-12-11  
**Version:** 1.0  
**Status:** ✅ Production - All services operational
