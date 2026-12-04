#!/usr/bin/env bash
# Runs on the server as the cPanel user. Pulls main, rebuilds, checks /health, rolls back if it fails.
set -euo pipefail
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
cd "$HOME/mytvcal"
BRANCH="${1:-main}"
PREV="$(git rev-parse HEAD)"
git fetch -q origin "$BRANCH"
git reset -q --hard "origin/$BRANCH"
NEW="$(git rev-parse --short HEAD)"

# Publish the website (additive: never deletes anything, so other domains' folders in public_html are untouched).
if [ -d site ] && [ -d "$HOME/public_html" ]; then cp -a site/. "$HOME/public_html/" && echo "Website published"; fi

up() { podman-compose up -d --build --force-recreate >/dev/null 2>&1; }
healthy() { for _ in $(seq 1 30); do curl -fsS http://127.0.0.1:3000/health >/dev/null 2>&1 && return 0; sleep 2; done; return 1; }

up
if healthy; then echo "Deployed $NEW"; podman image prune -f >/dev/null 2>&1 || true; exit 0; fi

echo "Health check failed for $NEW, rolling back to ${PREV:0:7}" >&2
git reset -q --hard "$PREV"
up
healthy && echo "Rolled back" >&2
exit 1
