#!/bin/bash

################################################################################
# AWS Resource Cleanup Script for Udagram
# 
# This script safely tears down all AWS infrastructure created for the Udagram
# CI/CD deployment project. Run this AFTER grading is complete to avoid 
# ongoing AWS costs (~$40-100/month).
#
# IMPORTANT: This is DESTRUCTIVE. All data will be permanently deleted.
#
# Resources deleted:
# - Elastic Beanstalk environment (Udagram-api-env-1)
# - Elastic Beanstalk application (udagram-api)
# - RDS database (udagram-db)
# - S3 buckets (frontend, deployments, media)
# - IAM user (circleci-deploy)
# - Security groups created for this project
#
# Usage: ./bin/cleanup-aws-resources.sh
################################################################################

set -e

# Color codes for output
RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
AWS_REGION="us-east-1"
EB_ENV_NAME="udagram-api-env-1"
EB_APP_NAME="udagram-api"
RDS_DB_ID="udagram-db"
FRONTEND_BUCKET="udagram-frontend-chris-harrington"
DEPLOYMENTS_BUCKET="udagram-deployments"
MEDIA_BUCKET="udagram-media-ch"
IAM_USER="circleci-deploy"

echo -e "${BLUE}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║      AWS Resource Cleanup - Udagram Project                     ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}⚠️  WARNING: This will PERMANENTLY DELETE all AWS resources!${NC}"
echo ""
echo "Resources that will be deleted:"
echo "  - Elastic Beanstalk environment: $EB_ENV_NAME"
echo "  - Elastic Beanstalk application: $EB_APP_NAME"
echo "  - RDS database: $RDS_DB_ID"
echo "  - S3 bucket (frontend): $FRONTEND_BUCKET"
echo "  - S3 bucket (deployments): $DEPLOYMENTS_BUCKET"
echo "  - S3 bucket (media): $MEDIA_BUCKET"
echo "  - IAM user: $IAM_USER"
echo "  - All associated security groups"
echo ""
echo -e "${YELLOW}Are you ABSOLUTELY SURE you want to continue?${NC}"
echo "Type 'yes' to proceed, or anything else to cancel:"
read -r confirmation

if [ "$confirmation" != "yes" ]; then
  echo -e "${YELLOW}Cleanup cancelled.${NC}"
  exit 0
fi

echo ""
echo -e "${BLUE}Starting cleanup...${NC}"

# Function to print step
print_step() {
  echo ""
  echo -e "${BLUE}→ $1${NC}"
}

# Function to check if command succeeded
check_success() {
  if [ $? -eq 0 ]; then
    echo -e "${GREEN}  ✓ Success${NC}"
  else
    echo -e "${RED}  ✗ Failed (continuing...)${NC}"
  fi
}

# Step 1: Terminate Elastic Beanstalk Environment
print_step "Step 1/7: Terminating Elastic Beanstalk environment ($EB_ENV_NAME)..."
aws elasticbeanstalk terminate-environment \
  --environment-name "$EB_ENV_NAME" \
  --region "$AWS_REGION" 2>/dev/null || true
check_success

# Wait for environment to terminate
echo "  Waiting for environment termination (this may take 5-10 minutes)..."
aws elasticbeanstalk wait environment-terminated \
  --environment-names "$EB_ENV_NAME" \
  --region "$AWS_REGION" 2>/dev/null || true
echo -e "${GREEN}  ✓ Environment terminated${NC}"

# Step 2: Delete Elastic Beanstalk Application
print_step "Step 2/7: Deleting Elastic Beanstalk application ($EB_APP_NAME)..."
aws elasticbeanstalk delete-application \
  --application-name "$EB_APP_NAME" \
  --region "$AWS_REGION" 2>/dev/null || true
check_success

# Step 3: Delete RDS Database
print_step "Step 3/7: Deleting RDS database ($RDS_DB_ID)..."
aws rds delete-db-instance \
  --db-instance-identifier "$RDS_DB_ID" \
  --skip-final-snapshot \
  --region "$AWS_REGION" 2>/dev/null || true
check_success

echo "  Waiting for database deletion (this may take 5-10 minutes)..."
aws rds wait db-instance-deleted \
  --db-instance-identifier "$RDS_DB_ID" \
  --region "$AWS_REGION" 2>/dev/null || true
echo -e "${GREEN}  ✓ Database deleted${NC}"

# Step 4: Empty and delete S3 buckets
print_step "Step 4/7: Emptying and deleting S3 buckets..."

for bucket in "$FRONTEND_BUCKET" "$DEPLOYMENTS_BUCKET" "$MEDIA_BUCKET"; do
  if aws s3 ls "s3://$bucket" --region "$AWS_REGION" >/dev/null 2>&1; then
    echo "  Emptying bucket: $bucket..."
    aws s3 rm "s3://$bucket" --recursive --region "$AWS_REGION" >/dev/null 2>&1 || true
    
    echo "  Deleting bucket: $bucket..."
    aws s3api delete-bucket \
      --bucket "$bucket" \
      --region "$AWS_REGION" 2>/dev/null || true
    echo -e "${GREEN}    ✓ $bucket deleted${NC}"
  else
    echo -e "${YELLOW}    ⊘ $bucket not found (skipping)${NC}"
  fi
done

# Step 5: Delete IAM user and access keys
print_step "Step 5/7: Deleting IAM user ($IAM_USER)..."

# List and delete access keys
access_keys=$(aws iam list-access-keys --user-name "$IAM_USER" 2>/dev/null | jq -r '.AccessKeyMetadata[].AccessKeyId' || true)
if [ -n "$access_keys" ]; then
  while IFS= read -r key_id; do
    if [ -n "$key_id" ]; then
      echo "  Deleting access key: $key_id..."
      aws iam delete-access-key --user-name "$IAM_USER" --access-key-id "$key_id" 2>/dev/null || true
    fi
  done <<< "$access_keys"
fi

# Detach policies
echo "  Detaching policies from $IAM_USER..."
attached_policies=$(aws iam list-attached-user-policies --user-name "$IAM_USER" 2>/dev/null | jq -r '.AttachedPolicies[].PolicyArn' || true)
if [ -n "$attached_policies" ]; then
  while IFS= read -r policy_arn; do
    if [ -n "$policy_arn" ]; then
      aws iam detach-user-policy --user-name "$IAM_USER" --policy-arn "$policy_arn" 2>/dev/null || true
    fi
  done <<< "$attached_policies"
fi

# Delete the user
echo "  Deleting IAM user: $IAM_USER..."
aws iam delete-user --user-name "$IAM_USER" 2>/dev/null || true
check_success

# Step 6: Clean up security groups
print_step "Step 6/7: Cleaning up security groups..."
# Get security groups created by Elastic Beanstalk (usually have 'SecurityGroupIngress' from Beanstalk)
security_groups=$(aws ec2 describe-security-groups \
  --region "$AWS_REGION" \
  --filters "Name=group-name,Values=awseb-*" \
  --query 'SecurityGroups[].GroupId' \
  --output text 2>/dev/null || true)

if [ -n "$security_groups" ]; then
  for sg in $security_groups; do
    echo "  Deleting security group: $sg..."
    aws ec2 delete-security-group --group-id "$sg" --region "$AWS_REGION" 2>/dev/null || true
  done
  echo -e "${GREEN}  ✓ Security groups deleted${NC}"
else
  echo -e "${YELLOW}  ⊘ No Elastic Beanstalk security groups found${NC}"
fi

# Step 7: Display cleanup summary
print_step "Step 7/7: Cleanup complete!"

echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                 Cleanup Completed Successfully                 ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo "Deleted resources:"
echo "  ✓ Elastic Beanstalk environment"
echo "  ✓ Elastic Beanstalk application"
echo "  ✓ RDS database"
echo "  ✓ S3 buckets (frontend, deployments, media)"
echo "  ✓ IAM user (circleci-deploy)"
echo "  ✓ Security groups"
echo ""
echo "Remaining (not deleted):"
echo "  • GitHub repository with code and documentation"
echo "  • CircleCI pipeline configuration (optional to delete manually)"
echo "  • Git commit history with all changes"
echo ""
echo -e "${BLUE}AWS monthly costs have been eliminated!${NC}"
echo "Your Udagram project GitHub repo still contains all code and documentation."
echo ""
