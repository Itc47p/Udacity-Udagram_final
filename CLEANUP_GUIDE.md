# AWS Resource Cleanup Guide

**When to Run This:** After grading is complete and you've received your final grade.

## ⚠️ IMPORTANT

**This process is DESTRUCTIVE and PERMANENT.** All AWS resources will be deleted:
- Elastic Beanstalk environment and application
- RDS PostgreSQL database
- S3 buckets (frontend, deployments, media)
- IAM user (circleci-deploy)
- Security groups

**Once deleted, resources CANNOT be recovered.** Make sure grading is complete before proceeding.

---

## Resources That Will Be Deleted

| Resource | Type | Current Name | Approximate Cost |
|----------|------|--------------|------------------|
| Elastic Beanstalk | Compute | `udagram-api-env-1` | $10-50/month |
| RDS Database | Database | `udagram-db` | $20-50/month |
| S3 Buckets (3) | Storage | frontend, deployments, media | <$10/month |
| IAM User | Access Control | `circleci-deploy` | Free |
| **TOTAL MONTHLY COST** | | | **~$40-100/month** |

---

## What Will Remain After Cleanup

✅ **GitHub Repository** - Fully preserved with:
- All source code
- CI/CD configuration (.circleci/config.yml)
- Architecture documentation
- Deployment guides
- Complete git history
- All commits and branches

✅ **CircleCI Pipeline Configuration** - Still in GitHub (can delete manually if desired)

✅ **Local Files** - All project files on your machine

---

## How to Run Cleanup

### Prerequisites
- AWS CLI configured with credentials
- `jq` command-line JSON processor (usually pre-installed on macOS)
- Administrator access to AWS account

### Step 1: Verify AWS CLI Access

```bash
aws sts get-caller-identity
```

You should see your AWS account ID and user ARN.

### Step 2: Run the Cleanup Script

```bash
cd /Users/christopherharrington/APPDEV/UDACITY/CI_CD/Udagram_Harrington
./bin/cleanup-aws-resources.sh
```

### Step 3: Confirm the Deletion

The script will display all resources to be deleted and ask you to type `yes` to confirm.

**Type exactly:** `yes` (not y, not YES)

### Step 4: Wait for Completion

The script will:
1. Terminate Beanstalk environment (5-10 minutes)
2. Delete Beanstalk application
3. Delete RDS database (5-10 minutes)
4. Empty and delete S3 buckets
5. Delete IAM user and access keys
6. Clean up security groups

**Total time:** 15-20 minutes

---

## Manual Cleanup (If Script Fails)

If the automated script encounters issues, you can delete resources manually:

### Delete Elastic Beanstalk Environment
```bash
aws elasticbeanstalk terminate-environment \
  --environment-name udagram-api-env-1 \
  --region us-east-1
```

Then wait for termination:
```bash
aws elasticbeanstalk wait environment-terminated \
  --environment-names udagram-api-env-1 \
  --region us-east-1
```

### Delete Elastic Beanstalk Application
```bash
aws elasticbeanstalk delete-application \
  --application-name udagram-api \
  --region us-east-1
```

### Delete RDS Database
```bash
aws rds delete-db-instance \
  --db-instance-identifier udagram-db \
  --skip-final-snapshot \
  --region us-east-1
```

Then wait for deletion:
```bash
aws rds wait db-instance-deleted \
  --db-instance-identifier udagram-db \
  --region us-east-1
```

### Empty and Delete S3 Buckets
```bash
# Frontend bucket
aws s3 rm s3://udagram-frontend-chris-harrington --recursive --region us-east-1
aws s3api delete-bucket --bucket udagram-frontend-chris-harrington --region us-east-1

# Deployments bucket
aws s3 rm s3://udagram-deployments --recursive --region us-east-1
aws s3api delete-bucket --bucket udagram-deployments --region us-east-1

# Media bucket
aws s3 rm s3://udagram-media-ch --recursive --region us-east-1
aws s3api delete-bucket --bucket udagram-media-ch --region us-east-1
```

### Delete IAM User
```bash
# Delete access keys
aws iam list-access-keys --user-name circleci-deploy
# For each AccessKeyId:
aws iam delete-access-key --user-name circleci-deploy --access-key-id <KEY_ID>

# Detach policies
aws iam list-attached-user-policies --user-name circleci-deploy
# For each PolicyArn:
aws iam detach-user-policy --user-name circleci-deploy --policy-arn <POLICY_ARN>

# Delete user
aws iam delete-user --user-name circleci-deploy
```

### Delete Security Groups
```bash
# Find Elastic Beanstalk security groups
aws ec2 describe-security-groups \
  --region us-east-1 \
  --filters "Name=group-name,Values=awseb-*" \
  --query 'SecurityGroups[].GroupId'

# Delete each one
aws ec2 delete-security-group --group-id <GROUP_ID> --region us-east-1
```

---

## Verification After Cleanup

Verify all resources are deleted:

```bash
# Check Elastic Beanstalk environments
aws elasticbeanstalk describe-environments --region us-east-1

# Check RDS instances
aws rds describe-db-instances --region us-east-1

# Check S3 buckets
aws s3 ls

# Check IAM user
aws iam get-user --user-name circleci-deploy 2>/dev/null || echo "User deleted"
```

You should see **no resources** in the output.

---

## Keeping CircleCI Configuration

CircleCI pipeline definition remains in your GitHub repo but won't do anything since:
- AWS credentials are stored in CircleCI (can delete via CircleCI project settings)
- No live AWS resources exist to deploy to
- Pipeline can be manually deleted or left as documentation

To remove CircleCI environment variables:
1. Go to https://app.circleci.com
2. Navigate to your project settings
3. Go to "Environment Variables"
4. Delete the 10 Udagram variables

---

## Keeping GitHub Repository

**Your GitHub repo is FULLY PRESERVED and contains:**

✅ `.circleci/config.yml` - Complete CI/CD pipeline definition  
✅ `docs/ARCHITECTURE.md` - System architecture  
✅ `docs/DIAGRAMS.md` - ASCII architecture diagrams  
✅ `udagram/` - Full application source code  
✅ All git history and commits  

This can be referenced for future projects, learning, or resume purposes.

---

## If You Need to Redeploy Later

The GitHub repository contains everything needed to redeploy:
1. `.circleci/config.yml` - Full deployment automation
2. `DEPLOYMENT.md` - Setup instructions
3. Source code for API and frontend

Just recreate the AWS resources and re-push to trigger the CI/CD pipeline.

---

## Support

If you encounter issues during cleanup:

1. **Check AWS CLI is working:**
   ```bash
   aws sts get-caller-identity
   ```

2. **Check dependencies:**
   ```bash
   command -v jq  # Should output path to jq
   ```

3. **Run script with verbose output:**
   ```bash
   bash -x ./bin/cleanup-aws-resources.sh
   ```

4. **Manual cleanup:**
   Follow the "Manual Cleanup" section above

---

**Last Updated:** 2026-12-11  
**Script Version:** 1.0
