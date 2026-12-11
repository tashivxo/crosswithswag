# API deploy pipeline

GitHub Actions deploys the Spring Boot API (`api/`) to the Hetzner VPS. Vercel deploys the frontend separately and is not touched here.

| Branch | What runs |
| ------ | --------- |
| PR / `SIT` | `api-ci.yml`: `./mvnw -f api/pom.xml test` (Testcontainers) |
| `DEV` | tests, then `deploy-sandbox.yml` -> `api-sandbox` only (`/sandbox`, DB `swag_sandbox`, PayFast sandbox) |
| `main` | tests, then `deploy-prod.yml` -> live `api` only, behind the `production` environment approval |

Pipeline files are linted by `pipeline-lint.yml` (actionlint, shellcheck, `deploy/scripts/test/deploy-scripts.test.sh`).

## How live and sandbox stay separate

- Compose no longer builds `api`. `api` runs `swag-api:${API_TAG:-current}`, `api-sandbox` runs `swag-api:${API_SANDBOX_TAG:-sandbox-current}`.
- Tags live in `deploy/tags.env` (non-secret, gitignored; template `deploy/tags.env.example`).
- Sandbox builds from the worktree `/opt/crosswithswag-sandbox`, production from `/opt/crosswithswag-prod`. `/opt/crosswithswag` is only the git object store plus the home of `deploy/api.env`, `deploy/api-sandbox.env`, `deploy/tags.env`. Nothing is ever built from it, so checking out DEV there can no longer leak into the live container.
- `deploy-sandbox.sh <sha>` only runs `up -d --no-deps api-sandbox`. `deploy-prod.sh <sha>` only runs `up -d --no-deps --force-recreate api`.
- `deploy-prod.sh` refuses a sha not contained in `origin/main`, takes a `pg_dump -Fc` backup (to `/opt/crosswithswag-backups`) before recreating, ships that dump off-site to R2 (fail closed; missing `r2.env` is a temporary escape hatch), and restores the previous `API_TAG` if live health fails within about 3 minutes. See [`docs/runbooks/db-backups.md`](../docs/runbooks/db-backups.md).
- The workflows stream the scripts from the checked-out commit over SSH, so the VPS copy of the scripts is not trusted or needed.
- `DRY_RUN=1 deploy/scripts/deploy-prod.sh <sha>` prints the commands instead of running them.

The `api` image build uses the repo root as context (`docker build -f api/Dockerfile <worktree>`) because the Dockerfile copies `packages/catalog`.

## One-time VPS setup (as root)

1. Deploy user, in the docker group.

   ```bash
   adduser --disabled-password --gecos "" deploy
   usermod -aG docker deploy
   ```

   Docker group membership is root-equivalent: anyone with the deploy key can get root on this host. Treat the key accordingly (dedicated key, rotate on any suspicion, restrict with `restrict,command=` later if desired).

2. Authorize the GitHub key. Generate an ed25519 key pair somewhere safe (`ssh-keygen -t ed25519 -f swag-deploy -N ""`), then:

   ```bash
   install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
   echo '<contents of swag-deploy.pub>' >> /home/deploy/.ssh/authorized_keys
   chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
   ```

3. Ownership and worktrees.

   ```bash
   chown -R deploy:deploy /opt/crosswithswag
   install -d -m 700 -o deploy -g deploy /opt/crosswithswag-backups
   sudo -u deploy git -C /opt/crosswithswag fetch origin
   sudo -u deploy git -C /opt/crosswithswag worktree add --detach /opt/crosswithswag-sandbox origin/DEV
   sudo -u deploy git -C /opt/crosswithswag worktree add --detach /opt/crosswithswag-prod origin/main
   ```

   `deploy/api.env` and `deploy/api-sandbox.env` must stay readable by `deploy` (mode 600, owner `deploy`). The deploy user needs git read access to origin (public HTTPS is enough if the repo is readable; otherwise add a read-only deploy key). No push access is needed.

4. Merge this PR's compose and scripts into the VPS tree (`git pull` on a clean tree, or let the first pipeline run provide the scripts; the compose file is read from the worktree).

5. Create `deploy/tags.env` with the tags that are running today.

   ```bash
   cp /opt/crosswithswag/deploy/tags.env.example /opt/crosswithswag/deploy/tags.env
   ```

6. **Cut-over of the live `api` to the image tag. Requires Tashiv's explicit OK; this recreates the live container.** Both containers currently run image `crosswithswag-api:latest`.

   ```bash
   docker tag crosswithswag-api:latest swag-api:current
   docker tag crosswithswag-api:latest swag-api:sandbox-current
   cd /opt/crosswithswag
   docker compose -p crosswithswag --env-file deploy/api.env --env-file deploy/tags.env -f docker-compose.prod.yml config >/dev/null   # sanity check
   docker compose -p crosswithswag --env-file deploy/api.env --env-file deploy/tags.env -f docker-compose.prod.yml up -d --no-deps api api-sandbox
   ```

   Verify `https://api.crosswithswag.co.za/actuator/health` and `.../sandbox/actuator/health` return `{"status":"UP"...}`. Until this step is done, do not run the prod pipeline.

7. Pin the host key for GitHub: `ssh-keyscan -t ed25519 <host>` and compare the fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the VPS.

## GitHub configuration

Repository secrets: `VPS_HOST`, `VPS_DEPLOY_USER` (`deploy`), `VPS_DEPLOY_KEY` (private ed25519 key), `VPS_KNOWN_HOSTS` (the pinned known_hosts line from step 7).

Environment `production` (Settings > Environments): add Tashiv as required reviewer, restrict deployment branches to `main`. Without a reviewer the prod job runs unattended.

## Adding an `api-sit` sidecar later

See the comment block at the top of `.github/workflows/deploy-sandbox.yml`: new compose service and tag (`API_SIT_TAG`), `handle_path /sit*` in the Caddyfile, a `deploy-sit.sh` copy of the sandbox script, and a job triggered on pushes to `SIT`.
