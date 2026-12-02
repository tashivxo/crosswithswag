# VPS deploy (Spring + Postgres)

1. **DNS** — [`DNS_GODADDY.md`](DNS_GODADDY.md): `api` A → `46.225.208.93` is live; use only for changes (do not touch root `@`).
2. **Server** — `/opt/crosswithswag`, `bootstrap-vps.sh` once, then `docker compose --env-file deploy/api.env -f docker-compose.prod.yml up -d --build`.
3. **Vercel** — [`VERCEL.md`](VERCEL.md): `NEXT_PUBLIC_API_URL=https://api.crosswithswag.co.za` on V4 preview.
4. **PayFast** — [`PAYFAST_AFTER_VERIFICATION.md`](PAYFAST_AFTER_VERIFICATION.md): sandbox wallet on VPS now; live keys after V4 → `main`.
5. **Orders (no admin UI)** — [`ORDERS_RUNBOOK.md`](ORDERS_RUNBOOK.md): Postgres + PayFast handling for staff.