-- NULL = no price for a single session.
ALTER TABLE activity
    ADD COLUMN single_session_price_cents INT NULL;

ALTER TABLE activity
    ADD CONSTRAINT single_session_price_positive
        CHECK (single_session_price_cents > 0);