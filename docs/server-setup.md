# Server setup (cPanel account `mytvcal`, rootless Podman)

Everything runs inside the cPanel account `mytvcal` (home `/home/mytvcal`); root is only needed for the one-time steps.

1. **Root, once:** `usermod -s /bin/bash mytvcal`; `usermod --add-subuids 200000-265535 --add-subgids 200000-265535 mytvcal` (pick a range not used in /etc/subuid); `loginctl enable-linger mytvcal`; `dnf install -y epel-release podman-compose git`.
2. **GitHub read access:** as mytvcal create `~/.ssh/github_deploy` (ed25519), add the public key as a read-only deploy key on the repo, and add `Host github.com / IdentityFile ~/.ssh/github_deploy` to `~/.ssh/config`. Clone into `~/mytvcal`.
3. **Config:** `~/mytvcal/.env` from `.env.example` with a random `POSTGRES_PASSWORD` (chmod 600). Start: `podman-compose up -d --build` (with `XDG_RUNTIME_DIR=/run/user/<uid>`).
4. **Public URL:** create the `api.mytvcal.app` domain in cPanel; make sure it is **not excluded from AutoSSL** (cPanel -> SSL/TLS Status). As root install `deploy/apache-api.conf` as `proxy.conf` under `/etc/apache2/conf.d/userdata/{std,ssl}/2_4/mytvcal/api.mytvcal.app/`, then `/scripts/rebuildhttpdconf && /scripts/restartsrv_httpd`. The `/.well-known` exemption is required for certificate validation.
5. **Seed data:** `podman exec mytvcal_api_1 node dist/sources/probe.js`, then `node dist/jobs/cli.js sync-show-list`, `sync-catalog` (lists every watchable TVmaze show, ended ones included; about 5 minutes) and `sync-episodes`. `sync-catalog` then repeats weekly (Sunday 01:00 UTC). After that the worker refreshes nightly (02:00 / 02:30 UTC).
6. **Auto-deploy:** on the server create a key for GitHub Actions (`ssh-keygen -t ed25519 -f ~/.ssh/actions_deploy`, append the `.pub` to `~/.ssh/authorized_keys`). In the repo add Actions secrets `SSH_HOST` (server IP), `SSH_USER` (mytvcal), `SSH_KEY` (the private key), optional `SSH_PORT`. Every merge to `main` passes CI, then `deploy/deploy.sh` pulls, rebuilds, health-checks and rolls back on failure.
7. **Backups:** `deploy/backup.sh` dumps the database to Google Cloud Storage nightly (cron, see the script header).
