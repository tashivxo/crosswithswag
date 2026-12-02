# Orders runbook (no admin UI)

Staff use Postgres and the PayFast dashboard. All SQL below is run on the VPS (or any host where `swag-postgres` is up):

```bash
docker exec -it swag-postgres psql -U swag -d swag
```

Paste only the SQL blocks (not the `docker exec` line) into `psql`.

## Order statuses

In code, `OrderStatus` is: **CREATED**, **PAID**, **IN_PRODUCTION**, **DISPATCHED**. Only the PayFast ITN handler sets **PAID** automatically. Do not invent statuses (there is no **REFUNDED**).

Never set **CREATED → PAID** by hand except in the [reconciliation](#reconciliation-payfast-complete-but-row-still-created) case below.

## List recent orders

Shows ref, status, buyer email, total (`total_cents`), and creation time (`created_at`):

```sql
SELECT
  ref,
  status,
  email,
  total_cents,
  round(total_cents / 100.0, 2) AS total_zar,
  created_at
FROM orders
ORDER BY created_at DESC
LIMIT 25;
```

Single order by ref:

```sql
SELECT
  ref,
  status,
  email,
  name,
  phone,
  ship_method,
  subtotal_cents,
  shipping_cents,
  total_cents,
  payfast_payment_id,
  created_at,
  updated_at
FROM orders
WHERE ref = 'SWAG-XXXXXX';
```

Line items:

```sql
SELECT ol.sku, ol.size, ol.qty, ol.unit_price_cents, ol.product_name, ol.colourway_name
FROM order_lines ol
JOIN orders o ON o.id = ol.order_id
WHERE o.ref = 'SWAG-XXXXXX';
```

## Mark fulfilment progress

After payment is confirmed (**PAID**), move the order through production and dispatch. Always bump `updated_at`.

**In production:**

```sql
UPDATE orders
SET status = 'IN_PRODUCTION',
    updated_at = NOW()
WHERE ref = 'SWAG-XXXXXX'
  AND status = 'PAID';
```

**Dispatched:**

```sql
UPDATE orders
SET status = 'DISPATCHED',
    updated_at = NOW()
WHERE ref = 'SWAG-XXXXXX'
  AND status IN ('PAID', 'IN_PRODUCTION');
```

If `UPDATE 0`, check the current `status` with the list query above.

## Refunds

1. Process the refund in the **PayFast merchant dashboard** (source of truth).
2. Email the buyer from `orders@crosswithswag.co.za` with the refund confirmation.
3. Do **not** set a `REFUNDED` status in Postgres — that value does not exist on `orders.status`.
4. Note the refund in the existing buyer email thread (Gmail search: buyer address + order `ref`).

## Abandoned checkouts (orphan CREATED)

Checkout creates a row in **CREATED** before the buyer pays. Unpaid rows are normal.

- **Ignore** unless both are true:
  - `created_at` is older than **30 minutes**, and
  - PayFast shows the transaction **complete** for `m_payment_id` = the order `ref`.
- If only CREATED and PayFast has no complete payment, no action needed.

Stale CREATED rows (for spot checks):

```sql
SELECT ref, status, email, total_cents, created_at
FROM orders
WHERE status = 'CREATED'
  AND created_at < NOW() - INTERVAL '30 minutes'
ORDER BY created_at;
```

## Reconciliation: PayFast complete but row still CREATED

PayFast `m_payment_id` is the order **`ref`** (e.g. `SWAG-ABC123`).

1. In PayFast, find the completed payment and note `m_payment_id`, `pf_payment_id`, and `amount_gross` (ZAR).
2. In Postgres, confirm the order is still **CREATED** and `total_cents` matches PayFast (e.g. R410.00 → `41000`):

```sql
SELECT ref, status, total_cents, payfast_payment_id, created_at
FROM orders
WHERE ref = 'SWAG-XXXXXX';
```

3. Check **API ITN logs** on the VPS (Spring container) for that `m_payment_id` — signature failures, validate errors, or downtime explain a missed ITN:

```bash
docker compose --env-file deploy/api.env -f docker-compose.prod.yml logs api --tail=200 | grep -i payfast
```

4. When amount matches and payment is genuinely complete, set **PAID**, store PayFast’s payment id in `payfast_payment_id`, and update `updated_at`:

```sql
UPDATE orders
SET status = 'PAID',
    payfast_payment_id = 'PASTE_PF_PAYMENT_ID_FROM_PAYFAST',
    updated_at = NOW()
WHERE ref = 'SWAG-XXXXXX'
  AND status = 'CREATED';
```

5. **Email the buyer** (and include internal `orders@` copy) as you would after a normal paid order — ITN did not run `PaidOrderMailer` for this row.

Compare recent **PAID** rows to PayFast (audit):

```sql
SELECT ref, status, total_cents, payfast_payment_id, updated_at
FROM orders
WHERE status = 'PAID'
ORDER BY updated_at DESC
LIMIT 50;
```

Any **PAID** row with `payfast_payment_id` NULL after ITN should be rare; fix via reconciliation if PayFast shows paid.

## Mail check

There is **no** mail-sent column on `orders`. After ITN (or manual reconciliation), every **PAID** order should have:

- A confirmation email to the buyer (`email` on the row), and  
- A copy to **orders@crosswithswag.co.za** (with CSV on the internal copy when Resend is configured).

If mail is missing, resend manually from `orders@` using order details from the SQL above. Search Gmail for `ref` and the buyer address.

Recent paid orders to spot-check:

```sql
SELECT ref, email, total_cents, updated_at
FROM orders
WHERE status = 'PAID'
ORDER BY updated_at DESC
LIMIT 20;
```