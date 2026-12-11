#!/usr/bin/env bash
set -eu

case "${1:-}" in
  api)
    : "${API_URL:?Set API_URL to the API URL including /api/v0}"
    url="${API_URL%/}/"
    ;;
  frontend)
    : "${FRONTEND_URL:?Set FRONTEND_URL to the frontend website URL}"
    url="${FRONTEND_URL%/}/"
    ;;
  *)
    echo "Usage: bash .circleci/verify_deployment.sh api|frontend" >&2
    exit 2
    ;;
esac

for i in {1..30}; do
  if response=$(curl -fsS --max-time 10 "$url" 2>/dev/null); then
    if [ "$1" = api ] && [ "$response" = V0 ]; then
      echo "API is responding"
      exit 0
    fi
    if [ "$1" = frontend ]; then
      case "$response" in
        *"<app-root"*) echo "Frontend is responding"; exit 0 ;;
      esac
    fi
  fi
  echo "Attempt $i/30: $1 is not ready"
  if [ "$i" -lt 30 ]; then
    sleep 10
  fi
done

echo "Failed to verify $1 deployment at $url" >&2
exit 1
