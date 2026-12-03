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
cd backend && cp .env .env && cargo run

# 3. Frontend (Vite, http://localhost:5173)
cd frontend && cp .env .env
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
| `SEED_DEMO_USERS`         | `true` (absent = désactivé)                                | Crée `client@kineline.be` / `client` et `student@kineline.be` / `student`. **Dev uniquement** |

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

> La compilation a quand même besoin de la base (`DATABASE_URL`), car les macros `sqlx::query!` vérifient le SQL à la compilation.

### Tests d'intégration (`.http`) — contre l'API lancée

Fichiers `backend/tests/{health,auth,users}.http`, au format du client HTTP JetBrains (RustRover / IntelliJ) avec assertions.

1. Lancer la base et le backend (`docker compose up db` puis `cargo run`).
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

- **Tables** : nouveau fichier `backend/migrations/0003_xxx.sql` (joué automatiquement au démarrage). **Ne jamais modifier une migration déjà mergée** : SQLx refuse de démarrer si son contenu change ; créer une nouvelle migration à la place
- **Routes API** : un module dans `backend/src/controllers/`, branché dans `backend/src/app.rs`
- **Écrans** : à partir de `frontend/src/App.tsx`
