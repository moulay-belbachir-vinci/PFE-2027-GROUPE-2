-- The enumeration type

CREATE TYPE subscription_status AS ENUM ('pending_activation', 'active', 'ended');
CREATE TYPE payment_status AS ENUM ('pending', 'expired', 'succeeded');
CREATE TYPE payment_type AS ENUM ('online', 'cash', 'transfer');

-- The table creation

CREATE TABLE formula
(
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id   UUID         NOT NULL REFERENCES activity (id),
    description   VARCHAR(256) NOT NULL,
    session_count INT NULL,
    price_cents   INT          NOT NULL,
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    validity INTERVAL NOT NULL,

    CONSTRAINT price_cents_check CHECK (price_cents > 0),
    CONSTRAINT session_count_check CHECK (session_count > 0)
);

CREATE TABLE subscription
(
    id                 UUID PRIMARY KEY,
    user_id            UUID                NOT NULL REFERENCES users (id),
    formula_id         UUID                NOT NULL REFERENCES formula (id),
    activity_id        UUID                NOT NULL REFERENCES activity (id),
    price_paid_cents   INTEGER             NOT NULL CHECK (price_paid_cents > 0),
    remaining_sessions INTEGER NULL CHECK (remaining_sessions >= 0),
    start_date         DATE NULL,
    end_date           DATE NULL,
    status             subscription_status NOT NULL,
    created_at         TIMESTAMPTZ         NOT NULL DEFAULT now(),
    validity INTERVAL NOT NULL,

    CONSTRAINT subscription_active_has_dates CHECK (
        status <> 'active' OR (start_date IS NOT NULL AND end_date IS NOT NULL)
        ),

    CONSTRAINT end_date_after_start CHECK (
        end_date >= start_date
        )
);

CREATE UNIQUE INDEX subscription_one_active_per_activity
    ON subscription (user_id, activity_id) WHERE status = 'active';

CREATE UNIQUE INDEX subscription_one_pending_per_activity
    ON subscription (user_id, activity_id) WHERE status = 'pending_activation';


CREATE TABLE payment
(
    id                UUID PRIMARY KEY,
    user_id           UUID           NOT NULL REFERENCES users (id),
    subscription_id   UUID REFERENCES subscription (id),
    reservation_id    UUID REFERENCES reservation (id),
    amount_cents      INTEGER        NOT NULL CHECK (amount_cents > 0),
    payment_type      payment_type   NOT NULL,
    status            payment_status NOT NULL,
    stripe_session_id TEXT UNIQUE,
    recorded_by       UUID REFERENCES users (id),
    paid_at           TIMESTAMPTZ,
    created_at        TIMESTAMPTZ    NOT NULL DEFAULT now(),

    CONSTRAINT payment_succeeded_has_paid_at CHECK (
        status <> 'succeeded' OR (paid_at IS NOT NULL)
        ),

    CONSTRAINT payment_online_has_stripe_session CHECK (
        payment_type <> 'online' OR (stripe_session_id IS NOT NULL)
        ),

    CONSTRAINT payment_reservation_or_subscription CHECK (
        num_nonnulls(subscription_id, reservation_id) = 1
        )
);