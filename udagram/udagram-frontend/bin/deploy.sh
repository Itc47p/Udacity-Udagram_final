#!/usr/bin/env bash
set -eu

: "${FRONTEND_BUCKET:?Set FRONTEND_BUCKET to the frontend S3 bucket name}"
case "$FRONTEND_BUCKET" in
  *[!a-z0-9.-]* | .* | -* | *.) echo "FRONTEND_BUCKET must be an S3 bucket name, not a URL" >&2; exit 1 ;;
esac

aws s3 cp --recursive ./www "s3://${FRONTEND_BUCKET}/"
aws s3 cp --cache-control="max-age=0, no-cache, no-store, must-revalidate" ./www/index.html "s3://${FRONTEND_BUCKET}/"
aws s3 cp --cache-control="max-age=0, no-cache, no-store, must-revalidate" ./www/assets/runtime-config.js "s3://${FRONTEND_BUCKET}/assets/runtime-config.js"