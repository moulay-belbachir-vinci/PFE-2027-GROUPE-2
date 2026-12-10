-- Certificats médicaux : un client qui ne peut pas venir à une séance réservée dépose un justificatif.
-- Le dépôt annule la réservation (même hors délai) et rend le crédit d'abonnement.
-- Le fichier lui-même est dans le stockage S3 (MinIO) : la table ne garde que sa clé.

CREATE TABLE IF NOT EXISTS medical_certificate (
       id              UUID          PRIMARY KEY,
       -- un seul certificat par réservation
       reservation_id  UUID          NOT NULL UNIQUE REFERENCES reservation (id),
       user_id         UUID          NOT NULL REFERENCES users (id),

       file_key        TEXT          NOT NULL,   -- clé de l'objet dans le bucket
       file_name       VARCHAR(255)  NOT NULL,   -- nom d'origine (pour le téléchargement)
       content_type    VARCHAR(100)  NOT NULL,
       size_bytes      BIGINT        NOT NULL CHECK (size_bytes > 0),

       -- PENDING  = déposé, pas encore vérifié (la réservation est déjà annulée)
       -- ACCEPTED = l'admin a vérifié, rien ne change
       -- REJECTED = l'admin l'a refusé : la réservation redevient CONFIRMED et le crédit est repris
       status          VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
       reviewed_by     UUID          NULL REFERENCES users (id),
       reviewed_at     TIMESTAMPTZ   NULL,
       created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

       CONSTRAINT medical_certificate_status_check CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
       CONSTRAINT medical_certificate_reviewed CHECK (
           (status = 'PENDING') = (reviewed_at IS NULL)
       )
);

CREATE INDEX IF NOT EXISTS medical_certificate_status_idx ON medical_certificate (status, created_at);
