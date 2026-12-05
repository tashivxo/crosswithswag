# VPS deploy (Spring + Postgres)

1. **DNS** — [`DNS_GODADDY.md`](DNS_GODADDY.md): `api` A → `46.225.208.93` is live; use only for changes (do not touch root `@`).
2. **Server** — `/opt/crosswithswag`, `bootstrap-vps.sh` once, then `docker compose --env-file deploy/api.env -f docker-compose.prod.yml up -d --build`.
3. **Vercel** — [`VERCEL.md`](VERCEL.md): `NEXT_PUBLIC_API_URL=https://api.crosswithswag.co.za` on V4 preview.
4. **PayFast** — [`PAYFAST_AFTER_VERIFICATION.md`](PAYFAST_AFTER_VERIFICATION.md): sandbox wallet on VPS now; live keys after V4 → `main`.
5. **Orders (no admin UI)** — [`ORDERS_RUNBOOK.md`](ORDERS_RUNBOOK.md): Postgres + PayFast handling for staff.

## Before API deploy (PayFast `payfast_payment_id` unique index)

Flyway migration `V2__orders_payfast_payment_id_unique.sql` applies automatically on the next API container start. If duplicate `payfast_payment_id` values exist, the API **fails to boot** until they are resolved. **Do not apply a fixed-up production DB without Tashiv's OK.**

On the VPS, check duplicates (run in `psql` via [`ORDERS_RUNBOOK.md`](ORDERS_RUNBOOK.md)):

```sql
-- Non-null duplicates
SELECT payfast_payment_id, COUNT(*) AS n
FROM orders
WHERE payfast_payment_id IS NOT NULL
GROUP BY payfast_payment_id
HAVING COUNT(*) > 1;

-- Empty strings (distinct pf ids, but invalid for unique constraint semantics)
SELECT ref, payfast_payment_id
FROM orders
WHERE payfast_payment_id = '';
```

Resolve any rows the queries return before rolling out a build that includes V2.