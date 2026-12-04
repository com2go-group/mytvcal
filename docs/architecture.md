# Architecture

```
epguides "current shows" ─┐ nightly 02:00 UTC (syncShowList)
                          ├─> Postgres <── Fastify API <── Expo app (iOS/Android)
TVmaze (times, genres,   ─┘ nightly 02:30 UTC (syncEpisodes)      └─ local "airs soon" notifications
 popularity, IMDb id)                                          └─ push (FCM/APNs) for changes / "aired"  [next phase]
```

- **Time localisation**: every air time is a UTC instant (`episodes.airs_at`); each device stores its IANA zone and the API returns both the UTC instant and the local date/time. Episodes with no announced time have `airs_at = NULL` and show as "time TBA".
- **Schedule changes**: `replaceEpisodes` diffs each refresh; moved upcoming episodes are written to `schedule_changes` (used for "moved" badges now, push later).
- **Accounts**: anonymous per-install device token (`POST /v1/devices`); no sign-up. Separate secret URL for the calendar feed.
- **Calendar**: `GET /calendar/<feedToken>.ics` auto-updating subscription feed, driven by each show's `calendar` setting (`none|next|all`).
- **Jobs**: pg-boss in the `worker` container; `missed:'once'` catches up after downtime; failures are retried and logged in `job_runs`.
- **Epguides caveat**: the parser is tolerant but was written without live access; `npm run probe -w backend` verifies it, and the job refuses to run if fewer than `EPGUIDES_MIN_SHOWS` shows are found.

## API (v1)
`GET /health` · `GET /v1/shows?q&genre&country&sort=popular|recent&limit&offset` · `GET /v1/shows/:id` · `GET /v1/genres` · `GET /v1/countries` ·
`POST /v1/devices` · `GET|PATCH /v1/me` · `GET /v1/me/follows` · `PUT|DELETE /v1/me/follows/:showId` · `GET /v1/me/upcoming?days&pastDays` · `GET /calendar/:token.ics`
(authenticated routes: `Authorization: Bearer <token>`).

## Admin
`/admin` is a small private page (enabled only when `ADMIN_TOKEN` is set, 32+ characters) to attach links to shows (official site, licensed streaming page). Links appear in `GET /v1/shows/:id` as `links` and in the app's show page. Use official or licensed links only.
