# myTVcal

Follow your favourite TV shows; get episode times in your own time zone and a heads-up before or after they air.

- `backend/` Fastify + Postgres API and nightly scrapers (epguides list → TVmaze data). See `docs/architecture.md`.
- Run locally: `cp .env.example .env && docker compose up --build` (or `podman compose`), API on http://127.0.0.1:3000.
- Develop: `npm ci && npm run typecheck && npm test` (set `TEST_DATABASE_URL` for DB tests).
- Deploy: `docs/server-setup.md`.
