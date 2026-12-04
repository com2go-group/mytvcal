#!/usr/bin/env bash
# Runs on the server in /home/mytvcal/mytvcal. Pulls the new image, restarts api+worker, rolls back if /health fails.
set -euo pipefail
: "${API_IMAGE:?}"
COMPOSE="$(command -v podman >/dev/null && echo 'podman compose' || echo 'docker compose')"
[ -n "${GHCR_TOKEN:-}" ] && echo "$GHCR_TOKEN" | ${COMPOSE%% *} login ghcr.io -u "$GHCR_USER" --password-stdin
PREV="$(cat .current_image 2>/dev/null || true)"
export API_IMAGE
$COMPOSE pull api worker
$COMPOSE up -d
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/health >/dev/null; then echo "$API_IMAGE" > .current_image; echo "Deployed $API_IMAGE"; exit 0; fi
  sleep 2
done
echo "Health check failed" >&2
if [ -n "$PREV" ]; then API_IMAGE="$PREV" $COMPOSE up -d && echo "Rolled back to $PREV" >&2; fi
exit 1
