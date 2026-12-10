-- Renumérotée (anciennement 0007, en double avec 0007_create_formula_subscription_payment).
ALTER TABLE closure
    ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;