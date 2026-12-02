ALTER TABLE orders
    ADD CONSTRAINT orders_payfast_payment_id_unique UNIQUE (payfast_payment_id);