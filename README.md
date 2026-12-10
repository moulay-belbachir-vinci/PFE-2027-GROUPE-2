# Kineline

Plateforme de réservation de séances (aquagym, aquabike…) : **Rust** (Axum + SQLx) · **React + Vite** (TypeScript) · **PostgreSQL** · **MinIO** (stockage de fichiers compatible S3).

## Lancer tout (Docker)

```bash
docker compose up --build
```

- App web : http://localhost:3000
- API : http://localhost:8080/api/health
- PostgreSQL : `localhost:5432` (user / mot de passe / base : `kineline`)
- MinIO : API S3 http://localhost:9000, console http://localhost:9001 (`kineline` / `kineline-secret`)

Remettre la base et les fichiers à zéro : `docker compose down -v`

## Développer en local

```bash
# 1. Base de données + stockage de fichiers
docker compose up db minio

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
| `DB_PORT`           | `5432`      | Port de PostgreSQL sur la machine hôte |
| `S3_ACCESS_KEY`     | `kineline`  | Identifiant MinIO (et du backend en Docker) |
| `S3_SECRET_KEY`     | `kineline-secret` | Mot de passe MinIO (8 caractères minimum) |
| `S3_BUCKET`         | `kineline`  | Bucket des fichiers (créé par le backend au démarrage) |
| `MINIO_PORT` / `MINIO_CONSOLE_PORT` | `9000` / `9001` | Ports de MinIO sur la machine hôte |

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
| `SEED_DEMO_USERS`         | `true` (absent = désactivé)                                | Crée `client@kineline.be` / `client` et `student@kineline.be` / `student`. **Dev uniquement** |
| `FRONTEND_URL`            | `http://localhost:5173`                                    | Adresse du frontend (liens dans les emails, retour après paiement Stripe) |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | *(absentes)*                           | Paiement en ligne Stripe. Sans elles, le paiement en ligne est indisponible |
| `MAILJET_API_KEY` / `MAILJET_API_SECRET` | *(commentées)*                              | Envoi des emails. Absentes = les emails sont seulement écrits dans les logs |
| `MAILJET_SENDER_EMAIL` / `MAILJET_SENDER_NAME` | `noreply@kineline.be` / `KineLine`    | Expéditeur des emails                                                |
| `S3_ENDPOINT`             | `http://localhost:9000`                                    | Adresse de MinIO / S3 (`http://minio:9000` en Docker)                |
| `S3_REGION`               | `us-east-1`                                                | Région S3 (indifférente pour MinIO)                                  |
| `S3_BUCKET`               | `kineline`                                                 | Bucket des fichiers, créé au démarrage s'il n'existe pas             |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | `kineline` / `kineline-secret`                     | Identifiants MinIO / S3                                              |

Générer un secret JWT, par exemple : `openssl rand -base64 48`.

> Remarque : `docker-compose.yaml` ne transmet pas encore `JWT_SECRET`, `ADMIN_EMAIL` ni `ADMIN_PASSWORD` au service `backend`. Ces variables ne sont donc prises en compte qu'en lancement local (`cargo run`) pour le moment.

### Frontend (`frontend/.env.example`) — dev local uniquement

| Variable      | Défaut                    | Rôle                                                                 |
| ------------- | ------------------------- | -------------------------------------------------------------------- |
| `BACKEND_URL` | `http://localhost:8080`   | Adresse du backend relayée par le proxy Vite (`/api`). Non utilisée en Docker (nginx gère le relais) |

## Tests backend

### Tests unitaires (mock) — sans base de données

```bash
cd backend && cargo test
```

Les contrôleurs passent par des repositories (`UserRepository`, `HealthRepository` dans `backend/src/repositories/`).
Dans les tests, ils sont remplacés par des mocks générés par `mockall` (`MockUserRepository`, `MockHealthRepository`),
et les routes sont appelées en mémoire (`tower::ServiceExt::oneshot`). Les tests sont à côté du code, dans un module
`#[cfg(test)] mod tests` de chaque contrôleur ; les helpers communs sont dans `backend/src/test_utils.rs`.

### Tests d'intégration (`.http`) — contre l'API lancée

Fichiers `backend/tests/*.http` (`health`, `auth`, `users`, `reservations`, `subscriptions`, `payments`, `certificates`), au format du client HTTP JetBrains (RustRover / IntelliJ) avec assertions.

1. Lancer la base, MinIO et le backend (`docker compose up db minio` puis `cargo run`).
2. Ouvrir un fichier `.http`, choisir l'environnement **dev** (défini dans `backend/tests/http-client.env.json`).
3. *Run all requests in file* : chaque requête affiche ses tests ✅/❌.

`users.http` se connecte d'abord en admin, client et étudiant puis réutilise leurs tokens : exécutez le fichier **en entier**, avec `SEED_DEMO_USERS=true` dans `backend/.env`.

## Authentification et rôles (backend)

Rôles, du moins au plus privilégié : `client` < `student` < `admin` (enum `Role`, `backend/src/models/role.rs`).
Le login (`POST /api/auth/login`) renvoie un JWT contenant l'id (`sub`) et le rôle ; le frontend l'envoie ensuite dans le header `Authorization: Bearer <token>`.
`GET /api/auth/me` (token requis) renvoie l'utilisateur connecté : `{ id, first_name, last_name, email, role }`. Le rôle est relu en base, pas dans le token.

### Protéger une route

Ajouter `auth: AuthUser` dans les paramètres du handler : sans token valide, la route répond **401** sans appeler le handler. Ensuite, vérifier le rôle :

```rust
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::{AppJson, AppPath}};
use crate::models::role::Role;

// Personnel uniquement (étudiant ou admin) -> 403 pour un client
async fn modifier_planning(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<MonDto>,   // le body JSON toujours en dernier
) -> Result<Json<MaReponse>, AppError> {
    auth.require_min_role(Role::Student)?;
    // ... auth.id et auth.role sont disponibles
}

// L'utilisateur lui-même ou un admin
async fn get_user(State(state): State<AppState>, auth: AuthUser, AppPath(id): AppPath<Uuid>)
    -> Result<Json<UserResponse>, AppError> {
    auth.require_self_or_min_role(id, Role::Admin)?;
    // ...
}
```

| Besoin | Code |
| --- | --- |
| Connecté (n'importe quel rôle) | `auth: AuthUser` en paramètre, rien d'autre |
| Personnel (étudiant + admin) | `auth.require_min_role(Role::Student)?;` |
| Admin uniquement | `auth.require_min_role(Role::Admin)?;` |
| Soi-même ou admin | `auth.require_self_or_min_role(id, Role::Admin)?;` |

### Format des erreurs

Les handlers renvoient `Result<..., AppError>`. Toutes les erreurs ont le même format JSON :

```json
{ "code": "forbidden", "message": "Vous n'avez pas les droits nécessaires" }
```

| Status | `code` | Exemple |
| --- | --- | --- |
| 400 | `bad_request` | JSON illisible, id invalide dans l'URL |
| 401 | `unauthorized` | token absent / invalide / expiré, identifiants faux |
| 403 | `forbidden` | rôle insuffisant |
| 404 | `not_found` | ressource ou route inexistante |
| 415 | `unsupported_media_type` | `Content-Type` n'est pas `application/json` |
| 422 | `validation_error` | champ manquant ou de mauvais type |
| 500 | `internal_error` | erreur base ou bug (détail seulement dans les logs) |

- Utiliser `AppJson` / `AppPath` (`backend/src/extractors/json.rs`) à la place de `Json` / `Path` pour que leurs erreurs aient ce format.
- `?` convertit automatiquement les erreurs `sqlx` et `anyhow` en 500.
- Renvoyer une erreur métier : `return Err(AppError::NotFound("Séance introuvable".into()));`

## Stockage de fichiers (MinIO / S3)

Les fichiers envoyés par les utilisateurs (certificats médicaux) ne sont pas dans PostgreSQL : ils sont dans le bucket MinIO, et la base ne garde que leur clé (ex. `medical-certificates/<id>.pdf`).

- Le backend y accède via le trait `FileStorage` (`backend/src/services/storage_service.rs`) : `state.storage.put / get / delete`. En test, c'est `MockFileStorage`.
- MinIO n'est jamais exposé au navigateur : les fichiers passent par l'API (ex. `GET /api/certificates/:id/file`, admin uniquement).
- L'image `minio/minio` n'est plus publiée sur Docker Hub (projet archivé) : `docker-compose.yaml` utilise `cgr.dev/chainguard/minio`.
- Passer sur un vrai S3 (AWS, OVH, Scaleway…) : changer seulement les variables `S3_*`.

## Structure

```
backend/
  src/main.rs              # démarrage : config, base, seed, stockage S3, serveur
  src/app.rs               # toutes les routes /api
  src/controllers/         # une route = un handler (+ ses tests unitaires)
  src/services/            # logique métier, emails, stockage de fichiers
  src/repositories/        # requêtes SQL
  src/models/, src/dtos/   # types lus en base / reçus et renvoyés en JSON
  migrations/              # schéma SQL, joué automatiquement au démarrage
  tests/*.http             # tests d'intégration contre l'API lancée
frontend/
  src/main.tsx             # routes de l'application
  src/pages/               # une page = un écran
  src/components/kineline/ # design system (boutons, champs, tableaux…)
  src/services/            # appels à l'API (apiClient.ts ajoute le token)
  vite.config.ts           # proxy /api en dev + config des tests
  nginx.conf               # serveur statique + proxy /api en Docker
docker-compose.yaml        # db + minio + backend + frontend
```

## Où ajouter quoi

- **Tables** : nouveau fichier `backend/migrations/<numéro suivant>_xxx.sql` (joué automatiquement au démarrage). Vérifier sur `develop` le dernier numéro utilisé avant de merger : deux migrations avec le même numéro entrent en conflit. **Ne jamais modifier une migration déjà mergée** : SQLx refuse de démarrer sur toute base où elle a déjà été jouée (« migration N was previously applied but has been modified ») ; créer une nouvelle migration à la place
- **Routes API** : un module dans `backend/src/controllers/`, branché dans `backend/src/app.rs`
- **Fichiers** : `state.storage` (voir « Stockage de fichiers »)
- **Écrans** : une page dans `frontend/src/pages/`, déclarée dans `frontend/src/main.tsx`
