# Off-site Postgres backups

Encrypted, automated copies of the **live** `swag` database go to Cloudflare R2
bucket `crosswithswag-db-backups`. The sandbox database `swag_sandbox` is out of
scope. Local dumps under `/opt/crosswithswag-backups` still exist on the VPS;
this runbook is about the copies that leave the box.

Scripts live in `deploy/backup/`. They never log secret values.

## Architecture

```
swag-postgres (live DB `swag`)
        │  pg_dump -Fc, read-only (PGOPTIONS default_transaction_read_only)
        ▼
  plaintext .dump  →  sha256 sidecar  →  age encrypt to PUBLIC recipient
        │
        ▼
  rclone (RCLONE_CONFIG_R2_* env vars, no secrets in a config file)
        │
        ▼
  r2:crosswithswag-db-backups/{daily|weekly|monthly|predeploy}/
        │
        ▼
  verify remote MD5 (size if multipart / no MD5 ETag)
        │
        ▼
  delete local plaintext (original pre-deploy dumps stay)
```

| Piece | Where |
| ----- | ----- |
| Live DB | Docker `swag-postgres`, database `swag` (compose `POSTGRES_DB`) |
| On-VPS dumps | `/opt/crosswithswag-backups/swag-<UTC>-pre-<sha>.dump` (existing deploy hook) |
| Age public recipient | `/etc/crosswithswag/backup/age-recipient.txt` |
| Age **private** key | Tashiv's password manager + one offline copy. **Never on the VPS.** |
| R2 credentials | `/etc/crosswithswag/backup/r2.env` mode 600 (root-only) |
| Alert credentials | `/etc/crosswithswag/backup/alert.env` mode 600 |
| Installed scripts | `/usr/local/lib/crosswithswag/backup/` |
| Nightly backup | 02:00 Africa/Johannesburg (`00:00 UTC`), `swag-db-backup.timer` |
| Weekly prune | Sunday 03:00 SAST (`01:00 UTC`), keep 7 daily / 4 weekly / 6 monthly / 10 predeploy |
| Monthly restore test | 1st 04:00 SAST (`02:00 UTC`) on the VPS — **no-op** unless `SWAG_BACKUP_AGE_IDENTITY` is set (it must not be). Real restore test: admin PC with `--identity` |
| Prod Postgres | `postgres:16` (`docker-compose.prod.yml` / `docker-compose.yml`). Restore tests use the same major. |
| Failure email | `swag-backup-alert@.service` → Resend API |

Folder selection uses Africa/Johannesburg: every nightly dump is `daily/`; Sundays also write `weekly/`; the 1st of the month also writes `monthly/`. Pre-deploy dumps go to `predeploy/` only.

Object names: `swag-YYYYMMDDTHHMMSSZ.dump.age` plus `*.dump.sha256`. Pre-deploy: `swag-YYYYMMDDTHHMMSSZ-pre-<sha>.dump.age`.

RPO is **24 hours** (nightly timer + `Persistent=true` catches missed nights). RTO target is **under 2 hours** for a same-size VPS with the age identity and R2 credentials at hand (download, decrypt, `pg_restore` into a new container, cut over).

## One-time setup (Tashiv)

Do this on a trusted PC, then the VPS. Do not paste private keys into chat, tickets, or git.

### 1. Age keypair (on your PC)

```bash
age-keygen -o swag-db-backup.agekey
# Public line looks like: age1....
# Private file starts with: AGE-SECRET-KEY-1...
```

- Store `swag-db-backup.agekey` in the password manager.
- Keep **one** offline copy (printed or encrypted USB, stored separately).
- Copy **only** the `age1...` public recipient to the VPS (next step).
- Delete any extra copies of the private key from disk once the password manager and offline copy exist.

### 2. Public recipient on the VPS

SSH in and write the public key (not the private one):

```bash
sudo install -d -m 700 /etc/crosswithswag/backup
sudo tee /etc/crosswithswag/backup/age-recipient.txt >/dev/null <<'EOF'
age1...your-public-recipient-only...
EOF
sudo chmod 644 /etc/crosswithswag/backup/age-recipient.txt
```

### 3. R2 credentials on the VPS

Bucket `crosswithswag-db-backups` is created separately. Fill root-only env (do this over SSH; do not commit):

```bash
sudo install -m 600 /dev/null /etc/crosswithswag/backup/r2.env
sudo tee /etc/crosswithswag/backup/r2.env >/dev/null <<'EOF'
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
EOF
sudo chmod 600 /etc/crosswithswag/backup/r2.env
```

Endpoint used by rclone: `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`.

rclone talks to R2 as S3 with `provider=Cloudflare`, `no_check_bucket=true` (bucket-scoped tokens cannot HeadBucket/CreateBucket), and `no_head=true`. Flags are applied to `SWAG_BACKUP_R2_REMOTE` (default `r2`).

**Target OS / rclone:** the VPS installs `rclone` from apt. Current production box is rclone **1.60**. Ubuntu 22.04’s apt package is **1.53**, which is below Cloudflare’s rclone ≥ 1.59 note and will not behave the same. `no_head` is required on 1.60 because that version HEADs each new object with `?versionId=` after PUT; R2 does not implement object versioning and returns **501 NotImplemented**, then the retry succeeds because the object is already there.

### 4. Failure email (optional but recommended)

```bash
sudo install -m 600 /dev/null /etc/crosswithswag/backup/alert.env
sudo tee /etc/crosswithswag/backup/alert.env >/dev/null <<'EOF'
RESEND_API_KEY=
ALERT_TO=
ALERT_FROM=swag-backups@crosswithswag.co.za
EOF
sudo chmod 600 /etc/crosswithswag/backup/alert.env
```

`ALERT_FROM` must be a Resend-verified domain. If `RESEND_API_KEY` is empty the alert unit logs loudly and does not crash.

### 5. Install units and tools

From a checkout that contains `deploy/backup/` (after this branch is on the VPS, or from `/opt/crosswithswag-prod` once that worktree has the commit):

```bash
sudo bash deploy/backup/install.sh
```

Idempotent. Installs `age` / `rclone` if missing (`env DEBIAN_FRONTEND=noninteractive apt-get …`, then verifies both are on `PATH` and exits non-zero if not), systemd timers, `/etc/crosswithswag/backup` mode 700, empty `r2.env` mode 600 if absent, and a sudoers drop-in (validated with `visudo -cf` on a temp file, then installed mode 0440) so `deploy` can run `/usr/local/lib/crosswithswag/backup/backup.sh --ship-existing` as root. Only `--ship-existing` is permitted: `sudo-rs` / `visudo-rs` reject wildcards in command arguments, so there is no `$BACKUP_DIR/swag-*.dump` rule and no bare `backup.sh` line. `deploy-prod.sh` ships with `sudo -n … backup.sh --ship-existing` after writing the dump under `BACKUP_DIR`. `backup.sh` still accepts an explicit dump path when not going through sudoers: that path must be a regular file (not a symlink or directory) before resolve; `realpath -e` must land directly under `BACKUP_DIR`; the basename must match `^swag-[A-Za-z0-9T._-]+\.dump$`; extra arguments, unknown flags, and an empty-string argument are rejected. `--ship-existing` skips empty `swag-*.dump` files quietly (`deploy-prod.sh` can leave zero-byte files) and skips symlinks, directories, and badly named entries with a WARNING that names the file and the reason; it continues with the rest and exits non-zero only if a valid dump failed to ship. When any entries were skipped for symlink, non-regular, or bad-name reasons, a summary WARNING reports the skipped count (`skipped N invalid dump(s)`). All-invalid still exits 0 — zero-byte leftovers are the quiet skip, not that summary. A single explicit dump-path argument still fails hard when invalid. Hash and ciphertext are produced from one opened fd (a plaintext temp copy under `$TMPDIR`; do not point `TMPDIR` at a small tmpfs) so a later symlink swap is not uploaded, including a swap after the fd is open (copy / sha256 / age must not reopen the dump by path). After each `rclone copyto`, `upload_and_verify` compares the remote MD5 (`rclone hashsum MD5` / `lsjson --hash`) to the local ciphertext MD5 for single-part uploads, and falls back to size when R2 has no MD5 ETag (multipart). Mismatch fails the upload. The `.sha256` sidecar is uploaded before the `.age` ciphertext so a failed upload cannot leave an orphan `.age`. Re-run after backup script changes.

### 6. Ship dumps that already sit on the VPS (once)

```bash
sudo /usr/local/lib/crosswithswag/backup/backup.sh --ship-existing
```

Uploads each valid `/opt/crosswithswag-backups/swag-*.dump` to `predeploy/` exactly once (tracked in `/opt/crosswithswag-backups/.shipped`). Empty dumps are skipped quietly; other invalid candidates are skipped with a warning. If any were skipped for symlink, non-regular, or bad-name reasons, a summary WARNING includes the skipped count. Exit 0 when nothing valid needed shipping (including all-invalid / all-empty leftover dumps).

### Temporary deploy escape hatch

If `/etc/crosswithswag/backup/r2.env` is **absent** (or the R2 keys are still empty), `deploy-prod.sh` logs a loud `WARNING` and **continues**. Production deploys keep working until the keys are installed. Once `r2.env` has all three keys, an upload failure **stops the deploy before the api container is recreated**. `deploy-prod.sh` uses `--ship-existing`, which fails closed if an older unrelated dump in `BACKUP_DIR` fails to upload.

## Manual restore

Work on an admin machine (or a throwaway container host) that has the **private** age identity. Do not restore onto live `swag-postgres` in place.

1. Install `age`, `rclone`, and Docker (rclone ≥ 1.59, or 1.60 to match the VPS). Copy `r2.env` and the age identity onto that machine (never onto the VPS). Load rclone env **without printing secrets** (`set +x`; `export_rclone_env` never logs keys):

   ```bash
   set +x
   umask 077
   export SWAG_BACKUP_ETC=/path/to/etc-backup   # directory that contains r2.env
   # shellcheck source=deploy/backup/lib.sh
   . /path/to/crosswithswag/deploy/backup/lib.sh
   export_rclone_env
   rclone_conf="$(mktemp "${TMPDIR:-/tmp}/rclone-empty.XXXXXX")"
   : >"$rclone_conf"
   chmod 600 "$rclone_conf"
   export RCLONE_CONFIG="$rclone_conf"
   trap 'rm -f "$rclone_conf"' EXIT
   ```

2. List prefixes and pick a ciphertext (remote name defaults to `r2`):

   ```bash
   rclone lsf r2:crosswithswag-db-backups/daily/
   rclone lsf r2:crosswithswag-db-backups/weekly/
   rclone lsf r2:crosswithswag-db-backups/monthly/
   rclone lsf r2:crosswithswag-db-backups/predeploy/
   ```

3. Download the ciphertext **and** the `.sha256` sidecar, decrypt, then check the hash. The sidecar is `HASH  swag-….dump` (basename of the plaintext), so `sha256sum -c` must run in the directory that holds that filename:

   ```bash
   stem=swag-YYYYMMDDTHHMMSSZ
   rclone copyto r2:crosswithswag-db-backups/daily/${stem}.dump.age ./${stem}.dump.age
   rclone copyto r2:crosswithswag-db-backups/daily/${stem}.dump.sha256 ./${stem}.dump.sha256
   age -d -i /path/to/swag-db-backup.agekey -o "${stem}.dump" "${stem}.dump.age"
   sha256sum -c "${stem}.dump.sha256"
   ```

4. Restore into a **new** Postgres 16 container (same major as prod `docker-compose.prod.yml`), not `swag-postgres`:

   ```bash
   docker network create --internal swag-restore
   docker run -d --name swag-pg-restore --network swag-restore \
     -e POSTGRES_PASSWORD=choose-a-strong-password \
     -e POSTGRES_USER=swag -e POSTGRES_DB=swag postgres:16
   docker exec swag-pg-restore pg_isready -U swag -d swag
   docker cp "${stem}.dump" swag-pg-restore:/tmp/restore.dump
   docker exec swag-pg-restore pg_restore -U swag -d swag --no-owner --role=swag /tmp/restore.dump
   ```

5. Sanity-check (`orders` exists in production; `products` may not):

   ```bash
   docker exec swag-pg-restore psql -U swag -d swag -c \
     "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"
   docker exec swag-pg-restore psql -U swag -d swag -c "SELECT count(*) FROM orders"
   ```

6. Only after Tashiv's explicit OK: cut live traffic over to a restored instance (new volume / new container). Never `pg_restore` into the running live container as a shortcut.
7. `shred` or `rm` plaintext `${stem}.dump` on the admin machine. Keep the age identity out of the VPS.

### Restore test: VPS timer vs admin PC

The monthly systemd unit on the VPS runs `restore-test.sh` **with no identity**. `SWAG_BACKUP_AGE_IDENTITY` must stay unset there (the private key must not live on the VPS). In that case the script warns and **exits 0** — it is a no-op, not a decrypt/restore. That is expected. A real restore (download, decrypt, `sha256sum -c`, `pg_restore`) runs from an **admin PC**, not from the VPS timer.

The real restore test runs on an **admin PC** that holds the age identity:

```bash
SWAG_BACKUP_ETC=/path/to/etc-backup \
  ./deploy/backup/restore-test.sh --identity /path/to/swag-db-backup.agekey
```

Equivalent: `export SWAG_BACKUP_AGE_IDENTITY=/path/to/swag-db-backup.agekey` then run `restore-test.sh` (the `--identity` flag wins if both are set). The script downloads the latest daily `.age` **and** the `.sha256` sidecar, decrypts to the plaintext basename, and runs `sha256sum -c` **before pg_restore**. A sidecar mismatch fails closed (no restore). Then it starts a throwaway `postgres:16` container on a random localhost port, isolated from `swag_internal` / `swag_edge`, and always removes it.

Daily backups made before PR #78 have no `.sha256` sidecar. `restore-test.sh` fails closed on those objects with `sidecar is missing or empty` until they age out of the 7-day daily retention (or you restore a newer prefix that has a sidecar).

## Integrity failures (MD5 / size mismatch)

`upload_and_verify` does **not** delete a remote object after an MD5 or size mismatch. The bad object **stays in the bucket**. The run exits non-zero and, if `alert.env` is filled, `swag-backup-alert@.service` emails `ALERT_TO`. The non-zero exit and the alert are the only signals — rclone leaves the object in place. Remove it by hand after you confirm it is wrong (sidecar first if both exist):

```bash
rclone deletefile r2:crosswithswag-db-backups/daily/swag-YYYYMMDDTHHMMSSZ.dump.sha256
rclone deletefile r2:crosswithswag-db-backups/daily/swag-YYYYMMDDTHHMMSSZ.dump.age
```

Each upload logs `upload verify mode: md5` or `upload verify mode: size`. A WARNING is logged when `rclone hashsum MD5` or `rclone lsjson --hash` errors. rclone 1.60.1 `lsjson` does not return an ETag, so size fallback does not try to classify multipart vs single-part ETags.

## Verify backups are running

```bash
systemctl list-timers 'swag-db-*'
systemctl status swag-db-backup.timer swag-db-backup.service
journalctl -u swag-db-backup.service -n 50 --no-pager
```

`backup.sh` invokes rclone with no `--log-level` / `-v` (rclone default **NOTICE**). R2 501 retries are logged at ERROR/NOTICE, so they appear in the journal at that default; do not raise rclone verbosity for this check.

Confirm the rclone 501 retries are gone (should print nothing after a successful upload):

```bash
journalctl -u swag-db-backup.service -o cat --no-pager | grep -i NotImplemented
```

Confirm objects appear in R2. Load credentials through `lib.sh` so keys are not pasted into the shell history as `export` lines (`set +x`; do not `echo` env):

```bash
sudo /usr/local/lib/crosswithswag/backup/backup.sh   # or wait for 02:00 SAST

sudo bash -c '
  set +x
  . /usr/local/lib/crosswithswag/backup/lib.sh
  export_rclone_env
  rclone_conf="$(mktemp "${TMPDIR:-/tmp}/rclone-empty.XXXXXX")"
  : >"$rclone_conf"
  chmod 600 "$rclone_conf"
  export RCLONE_CONFIG="$rclone_conf"
  trap "rm -f \"$rclone_conf\"" EXIT
  rclone lsf r2:crosswithswag-db-backups/daily/
  rclone lsf r2:crosswithswag-db-backups/predeploy/
'
```

Prune dry-run:

```bash
sudo /usr/local/lib/crosswithswag/backup/prune.sh --dry-run
```

Prune lists the sidecar with `rclone lsjson` **before** deleting `.age`, then deletes a sidecar only when `Name` or `Path` equals the expected basename (for example `swag-….dump.sha256`). A nested object at `<sidecar>/Name` does not count as the sidecar being present, so prune will not fail closed after already deleting the `.age`.

A failed timer should journal an error and, if `alert.env` is filled, email `ALERT_TO`. If the key is missing you still get a loud journal line, not a crash.

On-VPS plaintext after a successful nightly run is deleted. Pre-deploy `.dump` files in `/opt/crosswithswag-backups` are kept (they are the local rollback copies) and also encrypted off-site.
