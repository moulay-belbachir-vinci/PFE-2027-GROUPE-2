-- Inscription des clients : l'adresse e-mail doit être confirmée (lien envoyé par e-mail)
-- avant de pouvoir se connecter.
--
-- DEFAULT now() : les comptes existants et ceux créés par l'admin ou le seed sont considérés
-- comme confirmés. Seule l'inscription publique insère explicitement NULL.
ALTER TABLE users
    ADD COLUMN email_verified_at TIMESTAMPTZ NULL DEFAULT now();

-- Hash SHA-256 du jeton envoyé dans le lien (le jeton en clair n'est jamais stocké).
ALTER TABLE users
    ADD COLUMN email_verification_token_hash TEXT NULL;

ALTER TABLE users
    ADD COLUMN email_verification_expires_at TIMESTAMPTZ NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_verification_token_hash_idx
    ON users (email_verification_token_hash)
    WHERE email_verification_token_hash IS NOT NULL;
