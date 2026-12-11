-- Réservations (couche C) : un utilisateur inscrit à une séance.

CREATE TABLE IF NOT EXISTS reservation (
       id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
       user_id            UUID         NOT NULL REFERENCES users(id),
       session_id         UUID         NOT NULL REFERENCES session(id),

       -- TRUE  = payée avec un crédit d'abonnement (UC06) : le crédit est rendu si on annule
       -- FALSE = séance payée à l'unité, "one shot" (UC04)
       with_subscription  BOOLEAN      NOT NULL DEFAULT FALSE,

       -- On ne supprime jamais une réservation : on la passe à CANCELED (on garde l'historique)
       status             VARCHAR(20)  NOT NULL DEFAULT 'CONFIRMED',
       created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),

       CONSTRAINT reservation_status_check CHECK (status IN ('CONFIRMED', 'CANCELED'))
);

-- Un utilisateur ne peut avoir qu'UNE réservation active par séance
-- (il peut par contre réserver à nouveau après avoir annulé).
CREATE UNIQUE INDEX IF NOT EXISTS reservation_user_session_active_key
    ON reservation (user_id, session_id)
    WHERE status = 'CONFIRMED';
