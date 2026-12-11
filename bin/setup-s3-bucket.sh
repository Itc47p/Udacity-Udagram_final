#!/usr/bin/env bash
set -eu

# Setup S3 bucket for frontend hosting
# Usage: FRONTEND_BUCKET=my-bucket AWS_REGION=us-east-1 bash bin/setup-s3-bucket.sh

: "${FRONTEND_BUCKET:?Set FRONTEND_BUCKET to the frontend S3 bucket name}"
: "${AWS_REGION:?Set AWS_REGION to the AWS region}"

echo "🔧 Setting up S3 bucket: ${FRONTEND_BUCKET}"

# Create bucket
echo "📦 Creating bucket..."
if aws s3 ls "s3://${FRONTEND_BUCKET}" --region "${AWS_REGION}" 2>&1 | grep -q 'NoSuchBucket'; then
  aws s3api create-bucket \
    --bucket "${FRONTEND_BUCKET}" \
    --region "${AWS_REGION}" \
    $([ "${AWS_REGION}" != "us-east-1" ] && echo "--create-bucket-configuration LocationConstraint=${AWS_REGION}")
  echo "✅ Bucket created"
else
  echo "✅ Bucket already exists"
fi

# Allow public access
echo "🔓 Enabling public access..."
aws s3api put-public-access-block \
  --bucket "${FRONTEND_BUCKET}" \
  --public-access-block-configuration \
  "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false" \
  --region "${AWS_REGION}"
echo "✅ Public access enabled"

# Enable static website hosting
echo "🌐 Enabling static website hosting..."
aws s3api put-bucket-website \
  --bucket "${FRONTEND_BUCKET}" \
  --website-configuration 'IndexDocument={Suffix=index.html},ErrorDocument={Key=index.html}' \
  --region "${AWS_REGION}"
echo "✅ Static website hosting enabled"

# Set bucket policy for public read
echo "📋 Setting bucket policy..."
aws s3api put-bucket-policy \
  --bucket "${FRONTEND_BUCKET}" \
  --policy "{
    \"Version\": \"2012-10-17\",
    \"Statement\": [{
      \"Effect\": \"Allow\",
      \"Principal\": \"*\",
      \"Action\": \"s3:GetObject\",
      \"Resource\": \"arn:aws:s3:::${FRONTEND_BUCKET}/*\"
    }]
  }" \
  --region "${AWS_REGION}"
echo "✅ Bucket policy applied"

echo ""
echo "🎉 Setup complete!"
echo "📱 Website URL: http://${FRONTEND_BUCKET}.s3-website-${AWS_REGION}.amazonaws.com"
