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

## Variables d'environnement

Chaque composant a son propre `.env.example`. Copiez-le en `.env` pour personnaliser les valeurs ; sans `.env`, les valeurs par défaut sont utilisées.

### Racine (`.env.example`) — PostgreSQL via Docker Compose

| Variable            | Défaut      | Rôle                                  |
| ------------------- | ----------- | ------------------------------------- |
| `POSTGRES_USER`     | `kineline`  | Utilisateur de la base                |
| `POSTGRES_PASSWORD` | `kineline`  | Mot de passe de la base               |
| `POSTGRES_DB`       | `kineline`  | Nom de la base                        |

### Backend (`backend/.env.example`) — lancement local `cargo run`

| Variable                  | Exemple / défaut                                           | Rôle                                                                 |
| ------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`            | `postgres://kineline:kineline@localhost:5432/kineline`     | Connexion PostgreSQL                                                 |
| `PORT`                    | `8080`                                                     | Port d'écoute de l'API                                               |
| `RUST_LOG`                | `info`                                                     | Niveau de logs (`tracing`)                                           |
| `JWT_SECRET`              | `une_longue?_chaine_aleatoire!`                            | Clé de signature des JWT. **À remplacer** par une valeur aléatoire longue |
| `JWT_EXPIRATION_SECONDS`  | *(commentée)* ex. `3600`                                   | Durée de validité des tokens. Si absente, pas d'expiration           |
| `ADMIN_EMAIL`             | `admin@kineline.be`                                        | Email de l'utilisateur admin créé au démarrage (seed)                |
| `ADMIN_PASSWORD`          | `admin`                                                    | Mot de passe de cet admin. **À changer** hors développement          |

Générer un secret JWT, par exemple : `openssl rand -base64 48`.

> Remarque : `docker-compose.yaml` ne transmet pas encore `JWT_SECRET`, `ADMIN_EMAIL` ni `ADMIN_PASSWORD` au service `backend`. Ces variables ne sont donc prises en compte qu'en lancement local (`cargo run`) pour le moment.

### Frontend (`frontend/.env.example`) — dev local uniquement

| Variable      | Défaut                    | Rôle                                                                 |
| ------------- | ------------------------- | -------------------------------------------------------------------- |
| `BACKEND_URL` | `http://localhost:8080`   | Adresse du backend relayée par le proxy Vite (`/api`). Non utilisée en Docker (nginx gère le relais) |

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
