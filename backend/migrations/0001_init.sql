-- Première migration : à remplir avec le schéma décidé en groupe.
-- Chaque nouveau fichier (0002_xxx.sql, 0003_xxx.sql…) est joué une seule fois,
-- automatiquement, au démarrage du backend.

-- Table des utilisateurs de Kineline
CREATE TABLE users (
       id             UUID          PRIMARY KEY,
       first_name     VARCHAR(100)  NOT NULL,
       last_name      VARCHAR(100)  NOT NULL,
       email          VARCHAR(255)  NOT NULL,
       password_hash  TEXT          NOT NULL,
       birth_date     DATE          NOT NULL,
       role           VARCHAR(20)   NOT NULL DEFAULT 'user',
       created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
       updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),

       CONSTRAINT users_email_key  UNIQUE (email),
       CONSTRAINT users_role_check CHECK (role IN ('user', 'student', 'admin'))
);