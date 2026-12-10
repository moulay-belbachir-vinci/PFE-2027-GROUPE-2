-- Renumérotée (anciennement 0008, en double avec 0008_add_subscription_to_reservation).
ALTER TABLE session
    ALTER COLUMN capacity SET DEFAULT 16;