-- Le rôle "user" devient "client" pour coller au DSD (issue #8).
-- Nouvelle migration plutôt que de modifier 0001 : une migration déjà appliquée ne doit
-- jamais être modifiée (SQLx vérifie son checksum et refuserait de démarrer).

ALTER TABLE users DROP CONSTRAINT users_role_check;

UPDATE users SET role = 'client' WHERE role = 'user';

ALTER TABLE users ALTER COLUMN role SET DEFAULT 'client';

ALTER TABLE users
    ADD CONSTRAINT users_role_check CHECK (role IN ('client', 'student', 'admin'));
