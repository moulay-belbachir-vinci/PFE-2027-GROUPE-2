# Guide d'utilisation du design Kineline

Ce guide explique comment construire une page qui a le look de [kineline.be](https://www.kineline.be)
avec les composants du projet. La vitrine vivante de tous les composants est la page **`/design`**
(`src/pages/DesignPage.tsx`) : lancez `npm run dev` puis ouvrez http://localhost:5173/design.

> Règle d'or : **réutiliser un composant de `src/components/kineline` avant d'écrire du HTML stylé à la main.**
> Si un besoin revient sur plusieurs pages, on ajoute un composant (voir [Ajouter un composant](#ajouter-un-composant)).

---

## Sommaire

1. [Les bases : Tailwind + thème](#1-les-bases--tailwind--thème)
2. [Couleurs](#2-couleurs)
3. [Typographie](#3-typographie)
4. [Formes, espacements, mise en page](#4-formes-espacements-mise-en-page)
5. [Composants](#5-composants)
6. [Recettes de pages](#6-recettes-de-pages)
7. [Messages : erreur, succès, chargement](#7-messages--erreur-succès-chargement)
8. [Accessibilité](#8-accessibilité)
9. [Ajouter un composant](#ajouter-un-composant)
10. [Pièges connus](#10-pièges-connus)

---

## 1. Les bases : Tailwind + thème

Le style se fait avec **Tailwind CSS v4** : des classes directement dans le JSX (`className="px-6 py-16"`).
Il n'y a **pas de fichier CSS par composant**.

Tout le thème est dans [`src/index.css`](../src/index.css), bloc `@theme` :

```css
@theme {
  --color-kl-teal: #005258;   /* -> bg-kl-teal, text-kl-teal, border-kl-teal… */
  --font-sans: 'Poppins', …;  /* -> police par défaut */
  --radius-kl: 40px;          /* -> rounded-kl */
  --container-kl: 1180px;     /* -> max-w-kl */
}
```

Chaque variable crée automatiquement des classes Tailwind. **Changer une valeur ici la change partout.**

Le même fichier fixe aussi des styles de base (`@layer base`) :

| Élément                | Style par défaut                                           |
| ---------------------- | ---------------------------------------------------------- |
| `html`                 | Poppins, 16px, interligne 1.7, texte gris `kl-grey-500`    |
| `h1`, `h2`, `h3`, `h4` | Extra-gras, **MAJUSCULES**, teal, interligne 1.1          |
| `:focus-visible`       | Contour lime vif de 3px (navigation au clavier)            |

Donc un simple `<h1 className="text-4xl">Comptes</h1>` est déjà au bon style : on ne précise que la taille.

### Assembler des classes : `cn`

```tsx
import { cn } from '../components/kineline/cn'

<div className={cn('border-2 px-4', error ? 'border-red-700' : 'border-kl-teal', disabled && 'opacity-45')} />
```

`cn` colle les classes et ignore `false` / `null` / `undefined`. **Il ne fusionne pas les conflits** :
ne mettez jamais deux classes du même type (deux `border-*` de couleur, deux `text-*` de couleur)
sur un élément, Tailwind ne garantit pas laquelle gagne. Utilisez un ternaire comme ci-dessus.

---

## 2. Couleurs

| Nom          | Classe (`bg-` / `text-` / `border-`) | Hex       | Usage                                             |
| ------------ | ------------------------------------ | --------- | ------------------------------------------------- |
| Teal         | `kl-teal`                            | `#005258` | Couleur principale : titres, menu, bordures       |
| Teal foncé   | `kl-teal-dark`                       | `#043A3F` | Footer, sections sombres, survols sur teal        |
| Teal profond | `kl-teal-deep`                       | `#022A2E` | Fond des blocs de code                            |
| Lime         | `kl-lime`                            | `#E0FE08` | **Bouton principal**, accents sur fond sombre     |
| Lime vif     | `kl-lime-strong`                     | `#A8EA08` | Survols, soulignés, contour de focus              |
| Sable        | `kl-sand`                            | `#E4DED4` | Sections claires chaudes, cartes `light`          |
| Gris 100     | `kl-grey-100`                        | `#F4F4F4` | Lignes paires des tableaux, bandeaux clairs       |
| Gris 200     | `kl-grey-200`                        | `#E8E8E8` | Fond du header, bordures fines                    |
| Gris 500     | `kl-grey-500`                        | `#666666` | Texte courant (par défaut)                        |
| Gris 900     | `kl-grey-900`                        | `#1E1E1E` | Texte fort (valeur d'un champ, 1re colonne)       |
| Rouge        | `red-700` (Tailwind)                 | –         | Erreurs uniquement                                |

Règles :

- **Le lime est rare** : un seul bouton lime (l'action principale) par écran.
- **Texte sur teal** : `text-white` (ou `text-white/85` pour un paragraphe), accents en `kl-lime`.
- **Texte sur lime** : toujours `text-kl-teal`, jamais blanc (illisible).
- **Pas de nouvelles couleurs en dur** (`bg-[#123456]`) : ajoutez une variable dans `@theme` si besoin.
- La transparence se fait avec `/` : `text-white/70`, `border-white/12`.

---

## 3. Typographie

Police unique : **Poppins** (chargée depuis Google Fonts dans `index.html`, graisses 300 à 900).

| Niveau      | Classes typiques                                                     | Exemple d'usage                |
| ----------- | -------------------------------------------------------------------- | ------------------------------ |
| Display     | `text-[clamp(56px,10vw,110px)] leading-[0.9] font-black uppercase`   | Grand mot « KINELINE »        |
| H1 de page  | `text-4xl` (le reste vient de la base)                               | « Comptes », « Connexion »   |
| H2 section  | `text-[42px] font-bold` ou `SectionHeading`                          | Titre de section               |
| H3          | `text-[23px]`                                                        | Titre de carte                 |
| Corps       | rien (16px) ou `text-[17px]` pour un texte d'intro                   | Paragraphes                    |
| Petit       | `text-sm` / `text-[13px] font-bold tracking-wide uppercase`          | Intitulés de champs, en-têtes  |

Effets propres au site :

- **Texte en contour** (signature visuelle) : `className="text-outline [--outline:var(--color-kl-teal)]"`.
  Exemple : le « 403 » de `ForbiddenPage`, le mot `display` de `SectionHeading`.
- **Mot souligné en lime** dans un titre : `<Highlight>`.

---

## 4. Formes, espacements, mise en page

- **Angles droits partout** : boutons, champs, cartes, tableaux. Pas de `rounded-*`.
  Seule exception : le `Hero` (`rounded-b-kl`, 40px en bas).
- **Bordures épaisses** : `border-2` pour les champs et boutons `outline`.
- **Largeur du contenu** : `max-w-kl` (1180px) + `mx-auto px-6`.
- **Largeurs de page courantes** (déjà utilisées) :

| Type de page                  | Conteneur `<main>`                                         |
| ----------------------------- | ---------------------------------------------------------- |
| Formulaire seul (connexion)   | `mx-auto flex max-w-md flex-col gap-8 px-6 py-16`         |
| Message (403, 404)            | `mx-auto flex max-w-xl flex-col items-start gap-6 px-6 py-16` |
| Liste / tableau (admin)       | `flex flex-col gap-8 px-6 py-16`                          |

- **Espacements** : `gap-*` sur un conteneur `flex` / `grid` plutôt que des marges sur chaque enfant.
  Le reset de Tailwind (preflight) met déjà toutes les marges à 0 : les `m-0` des pages existantes sont superflus mais sans danger.
- **Responsive** : mobile d'abord. On écrit le style mobile, puis on ajoute `sm:` (640px) / `lg:` (1024px).
  Grille de cartes qui s'adapte seule : `grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4`.

---

## 5. Composants

Tous s'importent depuis un seul point d'entrée :

```tsx
import { Button, TextField, Table, type TableColumn } from '../components/kineline'
```

### Button

```tsx
<Button onClick={save}>Enregistrer</Button>                   // <button> (type="button" par défaut)
<Button type="submit" fullWidth>Se connecter</Button>          // dans un <form>
<Button variant="secondary" to="/contact">Contact</Button>     // lien interne react-router
<Button variant="ghost" arrow href="https://…">Découvrir</Button> // lien externe <a>
<Button variant="outline" onDark size="sm">Annuler</Button>    // sur fond teal
```

| Prop        | Valeurs                                          | Défaut      |
| ----------- | ------------------------------------------------ | ----------- |
| `variant`   | `primary` (lime) · `secondary` (teal) · `outline` · `ghost` | `primary` |
| `size`      | `sm` · `md` · `lg`                               | `md`        |
| `arrow`     | ajoute « » » qui glisse au survol                | `false`     |
| `onDark`    | inverse `outline` / `ghost` pour un fond sombre  | `false`     |
| `fullWidth` | pleine largeur                                   | `false`     |
| `to` / `href` | transforme le bouton en lien                   | –           |

Quand utiliser quoi :

- `primary` : **l'action principale** de l'écran (une seule).
- `secondary` : action importante mais pas principale, ou bouton sur fond lime.
- `outline` : action secondaire (Annuler, Retour, Déconnexion).
- `ghost` + `arrow` : lien « Découvrir » dans une carte ou un texte.

> `type="button"` est mis par défaut : un `Button` dans un `<form>` n'envoie le formulaire
> que si vous écrivez `type="submit"`.

### TextField / PasswordField

```tsx
<TextField label="Email" type="email" autoComplete="email"
  value={email} onChange={(e) => setEmail(e.target.value)} required />
<TextField label="Email" error="Adresse email invalide." />   // bordure rouge + message
<PasswordField label="Mot de passe" autoComplete="current-password"
  value={password} onChange={(e) => setPassword(e.target.value)} />
```

- `label` est **obligatoire** (il est relié au champ pour les lecteurs d'écran).
- Accepte toutes les props d'un `<input>` (`type`, `placeholder`, `disabled`, `required`…).
- `className` s'applique au bloc entier (intitulé + champ + erreur) : c'est là qu'on met une largeur (`max-w-120`).
- `PasswordField` ajoute le bouton œil pour afficher / masquer.

### SelectField (choix unique)

```tsx
const options = [{ value: 'client', label: 'Client' }, { value: 'admin', label: 'Admin' }]

<SelectField label="Rôle" options={options} value={role} onChange={setRole} />
<SelectField label={`Rôle de ${name}`} options={options} value={role} onChange={…} compact hideLabel /> // dans un tableau
```

- `onChange` reçoit **directement la valeur** (`string`), pas un événement.
- Contrôlé (`value` + `onChange`) ou non contrôlé (`defaultValue`).
- `compact` = version petite (ligne de tableau, barre de filtres).
- `hideLabel` cache l'intitulé à l'écran mais le garde pour les lecteurs d'écran : donnez un label précis
  (« Rôle de Jane Doe », pas juste « Rôle »).
- `name` ajoute un `<input type="hidden">` si le champ est dans un vrai `<form>`.
- Ce n'est **pas** un `<select>` natif : liste teal stylée, utilisable au clavier (flèches, Entrée, Échap).

### MultiSelectField (choix multiples)

```tsx
<MultiSelectField label="Rôles" options={options} value={roles} onChange={setRoles}
  allLabel="Tous les rôles" placeholder="Aucun rôle" />
```

- `onChange` reçoit un `string[]`, **toujours dans l'ordre des options**.
- La liste reste ouverte pendant qu'on coche.
- Le champ affiche `placeholder` (rien coché), `allLabel` (tout coché) ou la liste des intitulés.

### Table

```tsx
const columns: TableColumn<UserAccount>[] = [
  { key: 'name',  header: 'Nom',   render: (u) => `${u.first_name} ${u.last_name}` },
  { key: 'email', header: 'Email', secondary: true, render: (u) => u.email },
  { key: 'role',  header: 'Rôle',  className: 'w-36 sm:w-56', render: (u) => <SelectField … compact hideLabel /> },
]

<Table columns={columns} rows={rows} rowKey={(u) => u.id}
  caption="Comptes" emptyMessage="Aucun compte." />
```

- La **1re colonne** identifie la ligne (en gras).
- `secondary: true` : la colonne disparaît sur mobile et son contenu passe en petit sous la 1re colonne.
  C'est la solution du projet pour les petits écrans (**pas de défilement horizontal**, qui couperait
  les listes déroulantes ouvertes dans les dernières lignes).
- `className` d'une colonne : surtout pour fixer une largeur.
- `caption` : titre pour les lecteurs d'écran (pas affiché).
- `emptyMessage` : à adapter au contexte (« Aucun compte ne correspond à « xyz ». »).

#### Recherche dans un tableau

Utilisez toujours la recherche partagée [`src/utils/search.ts`](../src/utils/search.ts) pour que toutes
les recherches du site se comportent pareil (accents et majuscules ignorés, chaque mot doit être trouvé) :

```tsx
import { matchesSearch } from '../utils/search'

const rows = users.filter((u) => matchesSearch([u.first_name, u.last_name, u.email], search))
```

### StatCard

```tsx
<section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
  <StatCard tone="teal" label="Prochaine séance" value="18:30" hint="Aquabike" />
  <StatCard label="Séances aujourd'hui" value={4} hint="1 annulée" />
  <StatCard label="Clients" value={clients} />   {/* null tant que ça charge -> affiche « … » */}
</section>
```

Carte de **chiffre clé** pour les tableaux de bord : intitulé en petites majuscules, grand chiffre, petite indication.

| Prop        | Rôle                                                                  | Défaut  |
| ----------- | --------------------------------------------------------------------- | ------- |
| `label`     | Ce que mesure le chiffre                                              | –       |
| `value`     | Le chiffre (`number` ou `string`) ; `null` = en chargement (« … »)    | –       |
| `hint`      | Petit texte sous le chiffre (contexte, détail, erreur)                | –       |
| `tone`      | `teal` (mise en avant) · `light` (gris clair)                         | `light` |
| `className` | Placement / dimension depuis la page                                  | –       |

- **Une seule carte `teal` par rangée** : le chiffre le plus important (même logique que le bouton lime).
- Toujours dans une grille `auto-fit` : les cartes passent seules à la ligne sur mobile.
- Donnez un `aria-label` à la `<section>` qui les contient (« Chiffres clés ») : c'est une région repérable.
- Chargement raté : `value="-"` et l'explication dans `hint` (« Chargement impossible »), pour que le reste
  du tableau de bord reste utilisable.

### Header

```tsx
const nav: NavItem[] = [
  { label: 'Aqualine', to: '/aqualine', children: [{ label: 'Aquabike', to: '/aquabike' }] },
  { label: 'Contact', to: '/contact' },
]
<Header items={nav} action={<Button size="sm" to="/login">Connexion</Button>} />
```

- `tone`: `light` (gris, défaut) ou `dark` (teal foncé). `sticky` : collé en haut (défaut `true`).
- Menu complet à partir de `lg` (1024px), burger en dessous. Lien actif souligné en lime.
- Dans l'application, **ne l'utilisez pas directement** : le header est déjà rendu par
  `components/NavBar.tsx` (dans `App.tsx`). Pour ajouter un lien selon le rôle, modifiez `profileItems()` dans `NavBar`.

### ProfileMenu

```tsx
<ProfileMenu name="Jane Doe" subtitle="Client"
  items={[{ label: 'Mes séances', to: '/mes-seances' }, { label: 'Mon espace', to: '/espace' }]}
  onLogout={logout} />
```

Bouton profil pour l'`action` du `Header` : pastille teal avec les initiales (lime), qui ouvre un menu teal
(nom, `subtitle`, liens, « Déconnexion » si `onLogout` est donné). Se ferme au clic dehors, sur Échap ou en
choisissant un lien. Sur desktop le menu flotte sous le bouton ; dans le burger (mobile) il s'ouvre en dessous.

### SectionHeading / Highlight

```tsx
<SectionHeading display="Fullservice" eyebrow="Localisation"
  title={<>Un spécialiste pour <Highlight>chaque</Highlight> pathologie</>}>
  Paragraphe d'introduction…
</SectionHeading>
```

| Prop      | Rôle                                                           | Défaut   |
| --------- | -------------------------------------------------------------- | -------- |
| `display` | Mot géant en contour au-dessus (décoratif, caché aux lecteurs d'écran) | –  |
| `eyebrow` | Petit texte au-dessus du titre                                 | –        |
| `align`   | `center` · `left`                                              | `center` |
| `tone`    | `light` (fond clair) · `dark` (fond teal)                      | `light`  |
| `as`      | `h1` · `h2` · `h3` (un seul `h1` par page)                     | `h2`     |

### Hero

```tsx
<Hero title="Kineline" tagline="Lifeline to your vitality"
  image="/photo.jpg" actions={<Button size="lg" to="#services">Nos services</Button>} />
```

Grand bandeau teal arrondi en bas, « K » en filigrane (`watermark={false}` pour l'enlever). Pour les pages vitrines.
`cutout="/images/kineline/hero-banner.png"` pose une image détourée (PNG transparent) en bas du bandeau,
devant le titre et derrière le sous-titre, comme sur kineline.be (utilisé par l'accueil).

### ServiceCard

```tsx
<ServiceCard title="Aqualine" tone="teal"
  action={<Button variant="ghost" onDark arrow size="sm" to="/aqualine">Découvrir</Button>}>
  aquabike, aquagym, cours de natation
</ServiceCard>
```

`image="/images/kineline/service-aqualine.jpg"` : photo de fond qui se fond dans la couleur de la carte vers le bas.
`to="/activities"` : **toute la carte devient le lien** et affiche « » Découvrir » (texte changeable avec `linkLabel`) ;
dans ce cas ne passez pas d'`action` (pas de lien dans un lien).

### FeatureBlock

```tsx
<section className="bg-kl-teal">
  <FeatureBlock image="/images/kineline/offre-podologie.jpg" imageAlt="Pieds nus" display="Podologie"
    title="Pieds comme moteurs" reverse
    action={<Button variant="ghost" onDark arrow to="/podologie">Découvrir</Button>}>
    <p className="m-0">Texte…</p>
  </FeatureBlock>
</section>
```

Bloc « photo carrée + texte » des sections sombres de kineline.be : mot géant en contour lime (`display`,
sa taille suit la largeur de la colonne), grand titre blanc, texte, action. À poser sur fond teal,
en alternant `reverse` (photo à droite) d'un bloc à l'autre. Côte à côte à partir de `lg`, empilés en dessous.

`tone` : `teal` (défaut, sombre) · `lime` (mise en avant) · `light` (sable). Adaptez le bouton au fond :
`onDark` sur `teal`, `variant="secondary"` sur `lime`.

### Footer

```tsx
<Footer tagline="Centre paramédical sur Tubize."
  columns={[
    { title: 'Contact', content: <p><strong>Téléphone</strong>+32 (0)2 355 33 24</p> },
    { title: 'Navigation', links: [{ label: 'Accueil', to: '/' }] },
  ]}
  bottom="© Kineline" />
```

Les `<strong>` dans `content` deviennent des intitulés lime en majuscules.

### Logo

```tsx
<Logo />                             // complet, teal, 40px de haut
<Logo tone="white" height={38} />    // sur fond sombre
<Logo variant="mark" tone="lime" />  // symbole « K » seul
```

`tone` : `teal` · `white` · `lime` · `dark` · `current` (prend la couleur du texte parent).
SVG inline : pas besoin d'image, nette à toutes les tailles.

---

## 6. Recettes de pages

### Page de liste (admin, personnel)

Modèle : [`AdminUsersPage.tsx`](../src/pages/AdminUsersPage.tsx), [`ClientsPage.tsx`](../src/pages/ClientsPage.tsx).

```tsx
<main className="flex flex-col gap-8 px-6 py-16">
  {/* titre + actions à droite (passent dessous sur mobile) */}
  <div className="flex flex-wrap items-end justify-between gap-4">
    <h1 className="m-0 text-4xl">Comptes</h1>
    <div className="flex flex-wrap gap-3">
      <Button size="sm" onClick={…}>Nouveau compte</Button>
      <Button size="sm" variant="outline" to="/admin">Tableau de bord</Button>
    </div>
  </div>

  {/* filtres */}
  <div className="flex flex-wrap items-start gap-4">
    <TextField label="Rechercher" type="search" className="w-full max-w-120" … />
    <MultiSelectField label="Rôles" className="w-full max-w-72" … />
  </div>

  {loading && <p className="m-0">Chargement…</p>}
  {error && <p role="alert" className="m-0 font-medium text-red-700">{error}</p>}
  {!loading && !error && (
    <>
      <p className="m-0 text-sm" aria-live="polite">{count} comptes</p>
      <Table … />
    </>
  )}
</main>
```

### Tableau de bord

Modèles : [`AdminDashboardPage.tsx`](../src/pages/AdminDashboardPage.tsx),
[`StudentSpacePage.tsx`](../src/pages/StudentSpacePage.tsx), [`ClientSpacePage.tsx`](../src/pages/ClientSpacePage.tsx).

```tsx
<main className="flex flex-col gap-10 px-6 py-16">
  {/* surtitre + titre à gauche, raccourcis à droite (un seul bouton lime) */}
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex flex-col gap-2">
      <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
      <h1 className="m-0 text-4xl">Tableau de bord</h1>
    </div>
    <div className="flex flex-wrap gap-3">
      <Button size="sm" to="/admin/utilisateurs">Gérer les comptes</Button>
      <Button size="sm" variant="outline" to="/clients">Clients</Button>
    </div>
  </div>

  {/* chiffres clés */}
  <section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
    <StatCard tone="teal" … />
    <StatCard … />
  </section>

  {/* une section par liste : titre h2 + lien « Voir tout » à droite */}
  <section className="flex flex-col gap-4">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 className="m-0 text-2xl">Prochaines séances</h2>
      <Button size="sm" variant="ghost" arrow to="/planning">Voir tout</Button>
    </div>
    <Table … />
  </section>
</main>
```

- Un tableau de bord **résume** : quelques lignes par tableau, et un « Voir tout » vers la page complète.
- Chaque bloc charge ses données **séparément** : si une requête échoue, seule sa partie affiche l'erreur.
- Les calculs sur les dates (aujourd'hui, 7 prochains jours…) sont dans [`src/utils/dashboard.ts`](../src/utils/dashboard.ts).
- L'heure de référence est figée au premier affichage (`const [now] = useState(() => new Date())`) :
  les chiffres ne bougent pas pendant qu'on lit la page.

### Page formulaire

Modèle : [`LoginPage.tsx`](../src/pages/LoginPage.tsx).

```tsx
<main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
  <h1 className="text-4xl">Connexion</h1>
  <form onSubmit={handleSubmit} className="flex flex-col gap-6">
    {error && <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">{error}</p>}
    <TextField label="Email" … disabled={submitting} />
    <Button type="submit" fullWidth disabled={submitting}>{submitting ? 'Connexion…' : 'Se connecter'}</Button>
  </form>
</main>
```

Pendant l'envoi : désactiver les champs et le bouton, et changer le texte du bouton (« Connexion… »).

### Page message (403, 404, vide)

Modèle : [`ForbiddenPage.tsx`](../src/pages/ForbiddenPage.tsx) : grand nombre en contour, titre, phrase,
bouton `secondary` avec flèche pour repartir.

---

## 7. Messages : erreur, succès, chargement

| Cas                        | Rendu                                                                         |
| -------------------------- | ----------------------------------------------------------------------------- |
| Erreur d'un champ          | prop `error` du champ (bordure + texte rouges)                                |
| Erreur de formulaire       | `<p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">` |
| Erreur de chargement       | `<p role="alert" className="m-0 font-medium text-red-700">`                   |
| Confirmation (succès)      | `<p role="status" className="m-0 font-medium text-kl-teal empty:hidden">`     |
| Chargement                 | `<p className="m-0">Chargement des comptes…</p>`                              |
| Compteur qui change        | `<p className="m-0 text-sm" aria-live="polite">`                              |

Ton des messages : en français, phrase complète, sans jargon technique, et qui dit quoi faire
(« Connexion impossible pour le moment, réessayez plus tard. »). Ne montrez jamais un message brut de l'API.

---

## 8. Accessibilité

Les composants s'en occupent déjà en grande partie ; dans les pages, il reste à :

- **Toujours donner un `label`** aux champs, même avec `hideLabel` (et le rendre précis dans un tableau).
- **Un seul `<h1>`** par page, puis des niveaux qui se suivent.
- `role="alert"` pour une erreur, `role="status"` / `aria-live="polite"` pour une info qui change.
- `aria-hidden="true"` sur ce qui est purement décoratif (icônes, mots en contour).
- Ne pas enlever le contour de focus lime (`outline-none`) sans en mettre un autre.
- Tester au clavier : Tab, Entrée, Espace, flèches et Échap doivent suffire.

---

## Ajouter un composant

1. Créer `src/components/kineline/MonComposant.tsx` (une fonction exportée par son nom, pas `export default`).
2. Props typées dans une `interface` avec un commentaire `/** … */` par prop (il apparaît dans l'autocomplétion).
3. Uniquement les couleurs `kl-*` du thème ; `cn()` pour les classes conditionnelles.
4. Accepter `className` si on veut pouvoir le placer / dimensionner depuis la page.
5. L'exporter dans [`src/components/kineline/index.ts`](../src/components/kineline/index.ts) (et ses types).
6. Ajouter un `MonComposant.test.tsx` à côté (voir les tests de `TextField` ou `Table`).
7. L'ajouter à la vitrine `DesignPage.tsx` : un `<Block>` avec des `<Stage>` (exemples) et un `<Code>`,
   plus une entrée dans `SECTIONS` pour le sommaire.
8. Compléter ce guide.

Un composant propre à une seule fonctionnalité (ex. `CreateStaffForm`) va dans `src/components/`,
pas dans `kineline/` : ce dossier est réservé aux briques génériques du design.

---

## 10. Pièges connus

- **Deux classes en conflit** (`border-kl-teal border-red-700`) : résultat imprévisible, `cn` ne fusionne pas.
  Choisir avec un ternaire.
- **Conteneur `overflow-*` autour d'un tableau ou d'un formulaire** : il coupe les listes de
  `SelectField` / `MultiSelectField` ouvertes. Utiliser `secondary` sur les colonnes plutôt que du scroll horizontal.
- **`onChange` des selects** : reçoit la valeur, pas `event.target.value`.
- **Liens internes** : `Button to="…"` ou `<Link>`, jamais `<a href="/…">` (recharge toute l'application,
  redemande `/auth/me` et vide tous les states).
- **Header et burger** : le passage au burger se fait sous `lg` (1024px). La description de la page `/design`
  indique encore « 900px » : c'est le code (1024px) qui fait foi.
