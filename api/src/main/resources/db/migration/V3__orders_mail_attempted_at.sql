-- Records that paid-order mail (buyer + orders@) was attempted after ITN PAID.
-- MUST NOT be applied to any live database without Tashiv's explicit OK.

ALTER TABLE orders
    ADD COLUMN mail_sent_at TIMESTAMPTZ NULL;
