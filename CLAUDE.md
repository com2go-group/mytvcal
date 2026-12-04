# myTVcal
TV-show tracker: Expo app (later) + Fastify/TypeScript backend in `backend/` + Postgres 16.
- Commands: `npm run typecheck`, `npm test` (set `TEST_DATABASE_URL` to run DB tests), `npm run build`.
- ESM with NodeNext: import with `.js` suffix. Times stored as UTC `timestamptz`; episodes without a known time have `airs_at NULL`.
- Sources: TVmaze (times, genres, popularity, IMDb id) + epguides (nightly "current shows" list; parser unverified live: run `npm run probe -w backend` on the server).
- Jobs: `npm run job -w backend -- syncShowList|syncEpisodes [--limit N] [--force]`; scheduled by pg-boss in `src/worker.ts`.
