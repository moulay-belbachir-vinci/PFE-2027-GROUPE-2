-- Script SQL de réinitialisation pour la démo client Kineline.
-- Vide uniquement les données applicatives (sans toucher à `_sqlx_migrations` ni au schéma).
-- Après exécution, relancer le backend (`cargo run`) avec `SEED_DEMO_USERS=true` dans `backend/.env` :
--   Get-Content backend\demo_reset.sql | docker compose exec -T db psql -U kineline -d kineline
-- (ou avec psql local : psql "$DATABASE_URL" -f backend/demo_reset.sql)

TRUNCATE TABLE
    medical_certificate,
    subscription_deferral,
    notification,
    password_reset_code,
    payment,
    reservation,
    subscription,
    session,
    closure,
    formula,
    schedule,
    activity,
    users
RESTART IDENTITY CASCADE;
