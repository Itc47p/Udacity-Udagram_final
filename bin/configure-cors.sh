#!/usr/bin/env bash
set -eu

# Configure CORS on media bucket for frontend origin
# Usage: MEDIA_BUCKET=my-media FRONTEND_BUCKET=my-frontend AWS_REGION=us-east-1 bash bin/configure-cors.sh

: "${MEDIA_BUCKET:?Set MEDIA_BUCKET to the media S3 bucket name}"
: "${FRONTEND_BUCKET:?Set FRONTEND_BUCKET to the frontend S3 bucket name}"
: "${AWS_REGION:?Set AWS_REGION to the AWS region}"

echo "🔧 Configuring CORS for: ${MEDIA_BUCKET}"

# Get frontend URL
FRONTEND_URL="http://${FRONTEND_BUCKET}.s3-website-${AWS_REGION}.amazonaws.com"
echo "📍 Frontend URL: ${FRONTEND_URL}"

# Create CORS configuration
cat > cors-config.json <<EOF
{
  "CORSRules": [
    {
      "AllowedOrigins": ["${FRONTEND_URL}", "http://${FRONTEND_BUCKET}.s3-website.amazonaws.com"],
      "AllowedMethods": ["GET", "PUT", "POST"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000,
      "ExposeHeaders": ["ETag", "x-amz-version-id"]
    }
  ]
}
EOF

# Apply CORS
echo "✅ Applying CORS configuration..."
aws s3api put-bucket-cors \
  --bucket "${MEDIA_BUCKET}" \
  --cors-configuration file://cors-config.json \
  --region "${AWS_REGION}"

echo "✅ CORS configuration applied"

# Verify
echo ""
echo "🔍 Verifying CORS configuration..."
aws s3api get-bucket-cors --bucket "${MEDIA_BUCKET}" --region "${AWS_REGION}" || echo "⚠️  Could not retrieve config"

echo ""
echo "🎉 CORS setup complete!"
echo "📤 Users can now upload photos from: ${FRONTEND_URL}"

# Cleanup
rm -f cors-config.json
