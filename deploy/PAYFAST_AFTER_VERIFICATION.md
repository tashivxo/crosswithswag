# PayFast sandbox on VPS

The API is live on the VPS. Checkout needs PayFast env vars in `deploy/api.env` on the VPS (never commit).

## 1. Sandbox on the VPS

Edit `/opt/crosswithswag/deploy/api.env` (never commit):

- `PAYFAST_MERCHANT_ID=10000100` — PayFast’s **published sandbox merchant id** (not a store-owned live merchant).
- `PAYFAST_MERCHANT_KEY` and `PAYFAST_PASSPHRASE` — values from [PayFast developer / sandbox documentation](https://developers.payfast.co.za/docs); set only on the VPS in `deploy/api.env`, not in git or the Next.js bundle.
- `PAYFAST_SANDBOX=true` — keep this until **Phase 4 live** below.

Reload env (a plain `restart` does **not** re-read `deploy/api.env`):

```bash
cd /opt/crosswithswag
docker compose --env-file deploy/api.env -f docker-compose.prod.yml up -d
```

### Sandbox payment method

In PayFast **sandbox**, checkout is the **PayFast wallet** only — not card or Instant EFT on the sandbox gateway.

**Buyer login for sandbox tests** (PayFast’s published sandbox buyer credentials, not our store secrets):

- Email: `sbtu01@payfast.io`
- Password: `clientpass`

## 2. PayFast dashboard (sandbox)

- ITN URL: `https://api.crosswithswag.co.za/v1/payfast/itn`
- Card + Instant EFT apply on the **live** dashboard after cutover (Phase 4), not for sandbox wallet tests.

## 3. End-to-end sandbox

1. Vercel V4 preview with `NEXT_PUBLIC_API_URL=https://api.crosswithswag.co.za`
2. Place a test order → PayFast sandbox (wallet + buyer credentials above) → return to `/order/confirmed`
3. Confirm ITN marks order `PAID` in Postgres and mail is sent when `RESEND_API_KEY` is set

## 4. Live money (Phase 4 — after V4 is on `main`)

Only **after V4 is promoted to `main`** (`V4_branch` → `DEV` → `SIT` → `main`):

- Set **live** `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, and `PAYFAST_PASSPHRASE` from the verified PayFast merchant dashboard (VPS `deploy/api.env` only).
- `PAYFAST_SANDBOX=false`
- `PAYFAST_RETURN_URL=https://crosswithswag.co.za/order/confirmed`
- `PAYFAST_CANCEL_URL=https://crosswithswag.co.za/checkout`
- `PAYFAST_NOTIFY_URL` stays `https://api.crosswithswag.co.za/v1/payfast/itn`
- On the **live** PayFast dashboard: enable **card** and **Instant EFT**.

## 5. Rollback before the first live customer pays

If you need to stop checkout on the public domain before switching to live keys:

- Set `PAYFAST_MERCHANT_ID=` (empty) on the VPS, then run `docker compose --env-file deploy/api.env -f docker-compose.prod.yml up -d` (not `restart api` — that skips reloading `api.env`).
- Checkout returns **400** instead of sending buyers to sandbox PayFast on production URLs.

Do not leave sandbox merchant credentials active against production shop return/cancel URLs after go-live intent.