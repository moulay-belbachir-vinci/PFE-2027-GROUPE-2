# Documentation du frontend Kineline

| Document                                   | Contenu                                                        |
| ------------------------------------------ | -------------------------------------------------------------- |
| [design-system.md](design-system.md)       | Guide d'utilisation du design : couleurs, typo, composants, recettes de pages |
| Ce fichier                                 | Démarrage, structure, conventions, session et rôles, tests     |

Stack : **React 19 + TypeScript**, **Vite**, **React Router 7**, **Tailwind CSS 4**, tests **Vitest + Testing Library**, lint **oxlint**.

---

## Démarrer

```bash
cp .env.example .env     # BACKEND_URL, défaut http://localhost:8080
npm install
npm run dev              # http://localhost:5173
```

Le backend doit tourner (voir le README à la racine). En dev, Vite relaie `/api/...` vers `BACKEND_URL` ;
en Docker c'est nginx (`nginx.conf`) qui le fait. **Le code appelle donc toujours `/api/...`, jamais une URL complète.**

Comptes de dev (si le backend a `SEED_DEMO_USERS=true`) : `admin@kineline.be` / `admin`,
`student@kineline.be` / `student`, `client@kineline.be` / `client`.

| Script                | Rôle                                         |
| --------------------- | -------------------------------------------- |
| `npm run dev`         | Serveur de dev avec rechargement à chaud     |
| `npm run build`       | Vérification TypeScript (`tsc -b`) + build   |
| `npm run lint`        | oxlint                                       |
| `npm test`            | Vitest en mode watch                         |
| `npm run coverage`    | Tests une fois + couverture (`coverage/`)    |

Avant de pousser : `npm run build`, `npm run lint` et `npx vitest run` doivent passer.

---

## Structure de `src/`

```
main.tsx              Routeur (createBrowserRouter) : toutes les routes sont déclarées ici
App.tsx               Layout racine : session (user, login, logout), NavBar, <Outlet context>
index.css             Thème Tailwind Kineline (@theme) + styles de base
../public/images/kineline/  Photos reprises de kineline.be (accueil vitrine)
components/
  kineline/           Design system générique (Button, TextField, Table…) -> voir design-system.md
  NavBar.tsx          Header de l'app, liens selon le rôle
  ProtectedRoute.tsx  Garde d'accès par rôle
  …                   Composants propres à une fonctionnalité (CreateStaffForm…)
pages/                Une page par route (XxxPage.tsx, export default)
services/             Appels à l'API (un fichier par ressource) + apiClient
types/                Types partagés (auth, context…), alignés sur le backend
utils/                Fonctions pures (search, password)
test/                 Outils de test (setup, mockFetch, renderWithContext)
```

---

## Ajouter une page

1. Créer `src/pages/MaPage.tsx` (en s'inspirant des recettes de [design-system.md](design-system.md#6-recettes-de-pages)).
2. Déclarer la route dans `main.tsx`, comme enfant de `/` (pour avoir la NavBar et le contexte).
3. Si elle est réservée à certains rôles, l'entourer de `ProtectedRoute` (voir ci-dessous).
4. Si elle doit apparaître dans le menu, l'ajouter dans `MENU_ITEMS` (vitrine, pour tous) ou `profileItems()`
   (menu profil, selon le rôle) de `components/NavBar.tsx`.

---

## Session et rôles

- Le **token JWT** est gardé dans le `localStorage` (`services/tokenStorage.ts`).
- Au démarrage, `App` recharge l'utilisateur via `GET /api/auth/me` ; pendant ce temps `authLoading` vaut `true`.
- Les pages lisent la session avec le contexte du routeur :

  ```tsx
  const { user, authLoading, login, logout } = useOutletContext<Context>()
  ```

- Rôles (`types/auth.ts`), du moins au plus privilégié : `client` < `student` < `admin`.
  L'ordre du tableau `ROLES` **est** la hiérarchie. Affichage : `ROLE_LABELS[role]`.
  Le **personnel** = `student` + `admin` (`STAFF_ROLES`, `isStaffRole`). Un client n'est pas « en dessous » du personnel :
  c'est un autre type de compte.

```tsx
<ProtectedRoute minRole="student"><ClientsPage /></ProtectedRoute>   // étudiant ou admin
<ProtectedRoute minRole="admin"><AdminPage /></ProtectedRoute>       // admin seulement
<ProtectedRoute roles={['client']}><ClientSpacePage /></ProtectedRoute> // client seulement
```

Non connecté -> redirection `/login`, qui ramène à la page demandée après la connexion ; rôle insuffisant -> page 403 (l'URL ne change pas).

**Vitrine et plateforme** : l'accueil `/` (`HomePage`) est la vitrine du site, visible par tous.
On ne redirige **jamais** automatiquement vers la plateforme : après la connexion on revient à la page demandée
(ou à l'accueil), et après la déconnexion on retourne à l'accueil. Connecté, le bouton « Connexion » de la navbar
devient un **bouton profil** (`ProfileMenu`) qui donne accès à la plateforme selon le rôle
(`profileItems()` dans `components/NavBar.tsx`) : « Mes séances » et « Mon espace » pour un client, etc.
**Le frontend ne fait que masquer** : la vraie protection est côté backend, chaque route API vérifie le rôle.

---

## Appeler l'API

Toujours passer par `apiFetch` (`services/apiClient.ts`), dans un fichier de `services/` :

```ts
async function getUsers(roles?: readonly Role[]): Promise<UserAccount[]> {
  const query = roles === undefined ? '' : `?roles=${roles.join(',')}`
  return apiFetch<UserAccount[]>(`/users${query}`)
}
```

`apiFetch` ajoute le token, envoie le body en JSON et **lève une `ApiError`** (`status`, `code`, `message`)
si la réponse n'est pas 2xx. Un 401 avec token déconnecte automatiquement l'utilisateur et renvoie vers `/login`.

Dans une page, traduire l'erreur en message lisible selon `error.status` (voir `roleErrorMessage`
dans `AdminUsersPage.tsx`) plutôt qu'afficher `error.message`.

Chargement dans un `useEffect` : utiliser le drapeau `ignore` pour qu'une réponse lente
n'écrase pas une plus récente (exemple dans `AdminUsersPage.tsx`).

---

## Tests

- Fichier `Xxx.test.tsx` **à côté** du fichier testé. Environnement jsdom (`vite.config.ts`).
- `src/test/setup.ts` nettoie le DOM, le `localStorage` et les mocks après chaque test.
- `mockFetch(status, body)` remplace `fetch` et renvoie le mock pour vérifier les appels.
- `renderWithContext(routes, { context: { user: userWithRole('admin') }, initialPath: '/admin' })`
  affiche une page avec un faux contexte de session, sans backend.

---

## Conventions

- **Textes à l'écran et commentaires en français**, noms de code en anglais.
- Flèches ASCII `->` dans le code, les commentaires et les commits (pas `→`).
- Composants `kineline/` : export nommé ; pages : `export default`.
- Types partagés avec le backend : mêmes noms de champs (`first_name`, `birth_date` au format `AAAA-MM-JJ`).
- Pas de `Math.random` pour un secret : `crypto.getRandomValues` (voir `utils/password.ts`).

---

## Reliquats du template Vite

À nettoyer à l'occasion (rien ne les utilise) :

- `src/App.css` n'est importé nulle part.
- `src/assets/react.svg`, `vite.svg`, `hero.png` : images du template.
- `frontend/README.md` est encore le README par défaut de Vite.
