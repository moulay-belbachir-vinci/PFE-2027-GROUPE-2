-- Codes temporaires de réinitialisation de mot de passe (flux déconnecté depuis /login)
CREATE TABLE IF NOT EXISTS password_reset_code (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash  TEXT        NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_code_user_created_idx
    ON password_reset_code (user_id, created_at DESC);
