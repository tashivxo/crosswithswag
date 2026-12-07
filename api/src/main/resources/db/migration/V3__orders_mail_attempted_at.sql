-- Records that paid-order mail (buyer + orders@) was attempted after ITN PAID.
-- Stamped before the send, so a NULL means mail was never attempted (e.g. orders
-- paid before this column existed). MUST NOT be applied to any live database
-- without Tashiv's explicit OK.

ALTER TABLE orders
    ADD COLUMN mail_attempted_at TIMESTAMPTZ NULL;
