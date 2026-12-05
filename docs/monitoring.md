# Monitoring

Two free checks cover almost everything. Use any uptime service (UptimeRobot, Better Stack, ...) with email alerts.

| Check | URL | Alerts when |
|---|---|---|
| API is up | `https://api.mytvcal.app/health` | the server or database is down |
| Nightly sync is healthy | `https://api.mytvcal.app/health/jobs` | no successful `sync-episodes` run in the last 36 hours (returns HTTP 503) |

Set both to check every 5 minutes with an HTTP status check (expect 200).

## Crash reports (optional)

1. Create a free project at sentry.io (platform: React Native) and copy its DSN.
2. Add it to the app build: in `mobile/eas.json`, under `build.production.env`, set `EXPO_PUBLIC_SENTRY_DSN`.
3. Build again. Reports include no user data (see `mobile/src/lib/monitoring.ts`). Nothing is sent until a DSN is set, and never in development.

## Where to watch (optional)

Create a free key at themoviedb.org/settings/api, add `TMDB_API_KEY=...` to `~/mytvcal/.env` on the server and redeploy. Without it the section is hidden in the app.

## Push notifications

The server job `send-push` runs every 15 minutes and sends one alert per follower when an upcoming episode moves.
Check it with `podman-compose logs worker | grep push`.
