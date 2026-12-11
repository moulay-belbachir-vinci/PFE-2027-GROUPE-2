-- Demandes de report d'abonnement pour incapacité temporaire avec certificat médical.
-- Le fichier justificatif est stocké dans S3 (MinIO) ; la table ne conserve que sa clé.

CREATE TABLE IF NOT EXISTS subscription_deferral (
    id                    UUID          PRIMARY KEY,
    subscription_id       UUID          NOT NULL REFERENCES subscription (id),
    user_id               UUID          NOT NULL REFERENCES users (id),

    incapacity_start_date DATE          NOT NULL,
    incapacity_end_date   DATE          NOT NULL,
    incapacity_days       INTEGER       NOT NULL CHECK (incapacity_days BETWEEN 1 AND 365),
    comment               VARCHAR(500)  NULL,

    file_key              TEXT          NOT NULL,
    file_name             VARCHAR(255)  NOT NULL,
    content_type          VARCHAR(100)  NOT NULL,
    size_bytes            BIGINT        NOT NULL CHECK (size_bytes > 0),

    -- PENDING  = demande soumise par le client, en attente de vérification admin
    -- APPROVED = approuvée par l'admin : l'abonnement actif est prolongé de incapacity_days
    -- REJECTED = refusée par l'admin : l'abonnement reste inchangé
    status                VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    reviewed_by           UUID          NULL REFERENCES users (id),
    reviewed_at           TIMESTAMPTZ   NULL,
    created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),

    CONSTRAINT subscription_deferral_dates_check CHECK (incapacity_end_date >= incapacity_start_date),
    CONSTRAINT subscription_deferral_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT subscription_deferral_reviewed CHECK (
        (status = 'PENDING') = (reviewed_at IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS subscription_deferral_status_idx
    ON subscription_deferral (status, created_at DESC);

CREATE INDEX IF NOT EXISTS subscription_deferral_user_idx
    ON subscription_deferral (user_id, created_at DESC);

-- Une seule demande PENDING à la fois par abonnement (une nouvelle reste possible après décision).
CREATE UNIQUE INDEX IF NOT EXISTS subscription_deferral_one_pending_per_sub
    ON subscription_deferral (subscription_id)
    WHERE status = 'PENDING';
