--  une réservation faite avec un abonnement retient lequel,
-- pour pouvoir lui rendre la séance si la réservation est annulée.
ALTER TABLE reservation
    ADD COLUMN subscription_id UUID NULL REFERENCES subscription (id);

ALTER TABLE reservation
    ADD CONSTRAINT reservation_subscription_needs_flag
        CHECK (subscription_id IS NULL OR with_subscription);