# Kineline — starter

Squelette minimal : **Rust** (Axum + SQLx) · **React + Vite** (TypeScript) · **PostgreSQL**, branchés ensemble.
Pas de logique métier : seulement une route `/api/health` qui prouve que Frontend → Backend → DB communiquent.

## Lancer tout (Docker)

```bash
docker compose up --build
```

- App web : http://localhost:3000 → doit afficher « API : ok · Base de données : ok »
- API : http://localhost:8080/api/health
- PostgreSQL : `localhost:5432` (user / mot de passe / base : `kineline`)

Remettre la base à zéro : `docker compose down -v`

## Développer en local

```bash
# 1. Base de données
docker compose up db

# 2. Backend
cd backend && cp .env.example .env && cargo run

# 3. Frontend (Vite, http://localhost:5173)
cd frontend && cp .env.example .env
npm install
npm run dev
```

En dev, Vite relaie `/api/...` vers `BACKEND_URL` (défaut `http://localhost:8080`, défini dans `frontend/.env`).
En Docker, c'est nginx (`frontend/nginx.conf`) qui fait ce relais vers le service `backend`.

## Structure

```
backend/
  src/main.rs              # serveur + connexion DB + route /api/health
  migrations/0001_init.sql # schéma SQL (à définir en groupe)
frontend/
  src/App.tsx              # écran de test qui appelle /api/health
  vite.config.ts           # proxy /api en dev
  nginx.conf               # serveur statique + proxy /api en Docker
  Dockerfile               # build Vite → image nginx
docker-compose.yaml        # db + backend + frontend
```

## Où ajouter quoi

- **Tables** : nouveau fichier `backend/migrations/0002_xxx.sql` (joué automatiquement au démarrage)
- **Routes API** : dans `backend/src/main.rs`, sur le routeur `api` (à découper en modules quand ça grossit)
- **Écrans** : à partir de `frontend/src/App.tsx`
