# Server setup (AlmaLinux 9 + WHM, Podman)

1. **Deploy user & folder**: `useradd -m deploy && mkdir -p /home/mytvcal/mytvcal && chown deploy /home/mytvcal/mytvcal`; add the public half of a new SSH key to `/home/deploy/.ssh/authorized_keys`. For rootless Podman: `loginctl enable-linger deploy` and `dnf install -y podman-compose` (or use `podman compose`).
2. **Config**: in `/home/mytvcal/mytvcal` create `.env` (see `.env.example`) with a strong `POSTGRES_PASSWORD` and `PUBLIC_BASE_URL=https://api.mytvcal.app`.
3. **DNS/SSL**: in WHM create subdomain `api.mytvcal.app` (A record to the server); AutoSSL issues the cert.
4. **Proxy**: EasyApache 4 → enable `mod_proxy`, `mod_proxy_http`. Install `deploy/apache-api.conf` as described inside it. The API only listens on `127.0.0.1:3000`.
5. **GitHub secrets** (repo → Settings → Secrets → Actions): `SSH_HOST`, `SSH_USER` (deploy), `SSH_KEY` (private key), optional `SSH_PORT`, `GHCR_READ_TOKEN` (classic PAT with `read:packages`, so the server can pull the private image).
6. **Backups**: `gcloud auth activate-service-account` with a bucket-writer key, copy `deploy/backup.sh` to `/home/mytvcal/mytvcal`, set `BACKUP_BUCKET=gs://...` and add the cron line from the script. Check the DB container name with `podman ps` and adjust if different.
7. **First run**: push to `main` → CI → deploy. Then verify live sources: `podman compose run --rm api node -e ...` or locally on the server `npm run probe -w backend`, and seed data with `npm run job -w backend -- syncShowList` then `syncEpisodes`.
