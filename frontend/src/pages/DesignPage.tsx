import { useState, type ReactNode } from 'react'
import {
  Button,
  Footer,
  Header,
  Hero,
  Highlight,
  Logo,
  MultiSelectField,
  PasswordField,
  SectionHeading,
  SelectField,
  ServiceCard,
  StatCard,
  Table,
  TextField,
  type FooterColumn,
  type LogoTone,
  type NavItem,
  type TableColumn,
} from '../components/kineline'
import { cn } from '../components/kineline/cn'
import { matchesSearch } from '../utils/search'

// Page vitrine du design system : chaque composant avec ses variantes
// et l'extrait de code pour l'utiliser.

const NAV: NavItem[] = [
  {
    label: 'Kinésithérapie',
    to: '/kinesitherapie',
    children: [
      { label: 'Kiné sportive', to: '/kinesitherapie/sport' },
      { label: 'Dry needling', to: '/kinesitherapie/dry-needling' },
      { label: 'Drainage lymphatique', to: '/kinesitherapie/drainage' },
    ],
  },
  {
    label: 'Aqualine',
    to: '/aqualine',
    children: [
      { label: 'Aquabike', to: '/aqualine/aquabike' },
      { label: 'Aquagym', to: '/aqualine/aquagym' },
      { label: 'Horaires', to: '/aqualine/horaires' },
    ],
  },
  { label: 'Ostéopathie', to: '/osteopathie' },
  { label: 'Podologie', to: '/podologie' },
  { label: 'Contact', to: '/contact' },
]

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Nous trouver',
    content: (
      <p>
        <strong>Adresses</strong>
        Rue du Boulet 9-15 – 1480 Tubize
        <br />
        Allée des Sports 5 – 1480 Tubize
      </p>
    ),
  },
  {
    title: 'Contact',
    content: (
      <p>
        <strong>Téléphone</strong>
        +32 (0)2 355 33 24
      </p>
    ),
  },
  {
    title: 'Navigation',
    links: [
      { label: 'Accueil', to: '/' },
      { label: 'Kinésithérapie', to: '/kinesitherapie' },
      { label: 'Aqualine', to: '/aqualine' },
      { label: 'Design system', to: '/design' },
    ],
  },
]

const COLORS = [
  { name: 'Teal', token: '--color-kl-teal', hex: '#005258', role: 'Couleur principale, titres, menu' },
  { name: 'Teal foncé', token: '--color-kl-teal-dark', hex: '#043A3F', role: 'Footer, sections sombres' },
  { name: 'Lime', token: '--color-kl-lime', hex: '#E0FE08', role: 'Bouton principal, accents' },
  { name: 'Lime vif', token: '--color-kl-lime-strong', hex: '#A8EA08', role: 'Survols, soulignés, focus' },
  { name: 'Sable', token: '--color-kl-sand', hex: '#E4DED4', role: 'Sections claires chaudes' },
  { name: 'Gris clair', token: '--color-kl-grey-200', hex: '#E8E8E8', role: 'Fond du header' },
  { name: 'Gris texte', token: '--color-kl-grey-500', hex: '#666666', role: 'Texte courant' },
  { name: 'Blanc', token: '--color-white', hex: '#FFFFFF', role: 'Fond, texte sur teal' },
]

const ROLE_OPTIONS = [
  { value: 'client', label: 'Client' },
  { value: 'student', label: 'Étudiant' },
  { value: 'admin', label: 'Admin' },
]

/** Démo contrôlée : la sélection est affichée sous le champ. */
function RolesFilterDemo() {
  const [roles, setRoles] = useState<string[]>(['student', 'admin'])
  return (
    <div className="flex flex-col gap-1.5">
      <MultiSelectField label="Rôles (choix multiples)" options={ROLE_OPTIONS} value={roles} onChange={setRoles} allLabel="Tous les rôles" />
      <code className="text-xs text-kl-grey-500">roles = {JSON.stringify(roles)}</code>
    </div>
  )
}

interface DemoPatient {
  id: string
  name: string
  email: string
  plan: string
}

const DEMO_PATIENTS: DemoPatient[] = [
  { id: '1', name: 'Élodie Martin', email: 'elodie.martin@exemple.be', plan: 'Aquagym' },
  { id: '2', name: 'Marc Dupont', email: 'marc.dupont@exemple.be', plan: 'Kiné sportive' },
  { id: '3', name: 'Jane Doe', email: 'jane.doe@exemple.be', plan: 'Ostéopathie' },
]

const DEMO_COLUMNS: TableColumn<DemoPatient>[] = [
  { key: 'name', header: 'Nom', render: (p) => p.name },
  { key: 'email', header: 'Email', secondary: true, render: (p) => p.email },
  { key: 'plan', header: 'Abonnement', render: (p) => p.plan, className: 'sm:w-40' },
]

/** Démo : tableau + recherche partagée (sans accents, mots dans n'importe quel ordre). */
function TableDemo() {
  const [search, setSearch] = useState('')
  const rows = DEMO_PATIENTS.filter((p) => matchesSearch([p.name, p.email, p.plan], search))
  return (
    <div className="flex w-full flex-col gap-4">
      <TextField label="Rechercher" type="search" placeholder="Essayez « elodie » ou « kine »" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-120" />
      <Table columns={DEMO_COLUMNS} rows={rows} rowKey={(p) => p.id} caption="Patients" emptyMessage={`Aucun patient ne correspond à « ${search.trim()} ».`} />
    </div>
  )
}

const SECTIONS = [
  ['couleurs', 'Couleurs'],
  ['typo', 'Typographie'],
  ['logos', 'Logos'],
  ['boutons', 'Boutons'],
  ['champs', 'Champs'],
  ['tableaux', 'Tableaux'],
  ['chiffres', 'Chiffres clés'],
  ['headers', 'Headers'],
  ['titres', 'Titres de section'],
  ['hero', 'Hero'],
  ['cartes', 'Cartes service'],
  ['footer', 'Footer'],
] as const

function Block({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-21 flex-col gap-4 pt-24">
      <div className="mb-2 border-l-6 border-kl-lime pl-4">
        <h2 className="text-3xl font-bold">{title}</h2>
        <p className="mt-1 max-w-180">{description}</p>
      </div>
      {children}
    </section>
  )
}

function Code({ children }: { children: string }) {
  return (
    <pre className="m-0 overflow-x-auto bg-kl-teal-deep px-6 py-4 font-mono text-[13px] leading-[1.6] text-[#d8f3f0]">
      <code>{children.trim()}</code>
    </pre>
  )
}

function Stage({ dark, sand, children, label }: { dark?: boolean; sand?: boolean; children: ReactNode; label?: string }) {
  return (
    <div className={cn('relative flex items-center justify-center border px-6 py-10', dark ? 'border-kl-teal bg-kl-teal' : sand ? 'border-kl-sand bg-kl-sand' : 'border-kl-grey-200 bg-white')}>
      {label && <span className={cn('absolute top-2 left-2.5 font-mono text-[11px]', dark ? 'text-white/60' : 'text-kl-grey-500')}>{label}</span>}
      {children}
    </div>
  )
}

const LOGO_TONES: { tone: LogoTone; bg: 'light' | 'dark' | 'sand' }[] = [
  { tone: 'teal', bg: 'light' },
  { tone: 'white', bg: 'dark' },
  { tone: 'lime', bg: 'dark' },
  { tone: 'teal', bg: 'sand' },
]

export default function DesignPage() {
  return (
    <div className="bg-white">
      <Header items={NAV} action={<Button size="sm" to="/reserver">Réserver</Button>} />

      <div className="flex flex-col gap-10 bg-kl-grey-100 px-6 pt-24 pb-10 [&_code]:bg-white [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_code]:text-kl-teal">
        <SectionHeading display="Design" eyebrow="Kineline UI" title={<>Les composants <Highlight>réutilisables</Highlight></>} as="h1">
          Couleurs, typographie et blocs repris de kineline.be. Tous les composants se trouvent dans{' '}
          <code>src/components/kineline</code> et s'importent depuis un seul fichier.
        </SectionHeading>
        <nav className="flex flex-wrap justify-center gap-2 [&_a]:border-2 [&_a]:border-kl-teal [&_a]:px-3.5 [&_a]:py-1.5 [&_a]:text-[13px] [&_a]:font-bold [&_a]:text-kl-teal [&_a]:uppercase [&_a]:no-underline [&_a]:transition-colors [&_a:hover]:bg-kl-teal [&_a:hover]:text-kl-lime" aria-label="Sommaire">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
      </div>

      <main className="mx-auto max-w-kl px-6 pb-24">
        <Block id="couleurs" title="Couleurs" description="Définies dans le @theme de src/index.css. Chaque couleur donne des classes Tailwind : bg-kl-teal, text-kl-lime, border-kl-sand…">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
            {COLORS.map((c) => (
              <div key={c.token} className="border border-kl-grey-200">
                <div className="h-24 border-b border-kl-grey-200" style={{ background: `var(${c.token})` }} />
                <div className="flex flex-col p-4 text-[13px] leading-normal">
                  <strong className="text-sm text-kl-teal uppercase">{c.name}</strong>
                  <code className="font-mono text-kl-grey-900">{c.token.replace('--color-', 'bg-')}</code>
                  <span>{c.hex}</span>
                  <small className="mt-1 text-kl-grey-500">{c.role}</small>
                </div>
              </div>
            ))}
          </div>
        </Block>

        <Block id="typo" title="Typographie" description="Poppins (Google Fonts). Titres en majuscules et en gras, texte courant gris en 400.">
          <Stage>
            <div className="flex w-full flex-col gap-6">
              <div>
                <span className="mb-1 block font-mono text-[11px] text-kl-grey-500">Display · 900</span>
                <p className="text-[clamp(56px,10vw,110px)] leading-[0.9] font-black text-kl-teal uppercase">Kineline</p>
              </div>
              <div>
                <span className="mb-1 block font-mono text-[11px] text-kl-grey-500">H1 · 800</span>
                <h1 className="text-4xl">Centre kinésithérapie sur Tubize</h1>
              </div>
              <div>
                <span className="mb-1 block font-mono text-[11px] text-kl-grey-500">H2 · 700 · 42px</span>
                <h2 className="text-[42px] font-bold">Notre philosophie : approche globale</h2>
              </div>
              <div>
                <span className="mb-1 block font-mono text-[11px] text-kl-grey-500">H3 · 800 · 23px</span>
                <h3 className="text-[23px]">Kinésithérapie du sport</h3>
              </div>
              <div>
                <span className="mb-1 block font-mono text-[11px] text-kl-grey-500">Corps · 400 · 17px</span>
                <p className="text-[17px]">
                  Chez Kineline, nous sommes convaincus que le mouvement est au cœur du bien-être. Nos kinésithérapeutes évaluent{' '}
                  <strong className="text-kl-teal">l'ensemble de la chaîne musculaire</strong>, la posture et les schémas de mouvement.
                </p>
              </div>
            </div>
          </Stage>
        </Block>

        <Block id="logos" title="Logos" description="SVG inline : la couleur s'adapte au fond via la prop tone. Deux variantes : logo complet et symbole seul.">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            {LOGO_TONES.map(({ tone, bg }) => (
              <Stage key={tone + bg} dark={bg === 'dark'} sand={bg === 'sand'} label={`tone="${tone}"`}>
                <Logo tone={tone} height={44} />
              </Stage>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            <Stage label='variant="mark"'>
              <Logo variant="mark" height={64} />
            </Stage>
            <Stage dark label='variant="mark" tone="lime"'>
              <Logo variant="mark" tone="lime" height={64} />
            </Stage>
            <Stage label="height={24}">
              <Logo height={24} />
            </Stage>
            <Stage label="height={72}">
              <Logo height={72} />
            </Stage>
          </div>
          <Code>{`
import { Logo } from '../components/kineline'

<Logo />                              // logo complet teal, 40px
<Logo tone="white" height={38} />     // sur fond sombre
<Logo variant="mark" tone="lime" />   // symbole « K » seul
          `}</Code>
        </Block>

        <Block id="boutons" title="Boutons" description="Angles droits, majuscules, gras. Le bouton primaire lime est réservé à l'action principale de la page.">
          <Stage label="Variantes sur fond clair">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button>Nos services</Button>
              <Button variant="secondary">Prendre rendez-vous</Button>
              <Button variant="outline">En savoir plus</Button>
              <Button variant="ghost" arrow>
                Découvrir
              </Button>
            </div>
          </Stage>
          <Stage dark label="Variantes sur fond sombre (onDark)">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button>Nos services</Button>
              <Button variant="outline" onDark>
                En savoir plus
              </Button>
              <Button variant="ghost" onDark arrow>
                Découvrir
              </Button>
              <Button variant="ghost" onDark arrow size="sm">
                Voir itinéraire
              </Button>
            </div>
          </Stage>
          <Stage label="Tailles et états">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button disabled>Désactivé</Button>
              <Button variant="secondary" arrow>
                Avec flèche
              </Button>
            </div>
          </Stage>
          <Code>{`
import { Button } from '../components/kineline'

<Button onClick={save}>Enregistrer</Button>             // <button>
<Button variant="secondary" to="/contact">Contact</Button> // lien interne (react-router)
<Button variant="ghost" arrow href="https://thib-o.be">Découvrir</Button>
<Button variant="outline" onDark size="sm">Annuler</Button>
          `}</Code>
        </Block>

        <Block id="champs" title="Champs" description="Intitulé en majuscules, angles droits, bordure teal et focus lime comme les boutons. Le champ mot de passe a un œil pour afficher la saisie. Les listes déroulantes sont entièrement Kineline (bloc teal comme les sous-menus du header), utilisables au clavier, avec une version compacte pour les tableaux. La version à choix multiples garde la liste ouverte pendant qu'on coche.">
          <Stage label="États">
            <div className="grid w-full max-w-180 gap-6 sm:grid-cols-2">
              <TextField label="Email" type="email" placeholder="prenom.nom@exemple.be" />
              <PasswordField label="Mot de passe" placeholder="Votre mot de passe" />
              <TextField label="Avec erreur" defaultValue="pas-un-email" error="Adresse email invalide." />
              <TextField label="Désactivé" defaultValue="Lecture seule" disabled />
              <SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="student" />
              <SelectField label="Compacte, intitulé caché" options={ROLE_OPTIONS} defaultValue="client" compact hideLabel className="self-end" />
              <RolesFilterDemo />
              <MultiSelectField label="Choix multiples, compacte" options={ROLE_OPTIONS} compact placeholder="Aucun rôle" className="self-end" />
            </div>
          </Stage>
          <Code>{`
import { PasswordField, SelectField, TextField } from '../components/kineline'

<TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
<PasswordField label="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} />
<TextField label="Email" error="Adresse email invalide." />   // bordure rouge + message
<SelectField label="Rôle" options={[{ value: 'client', label: 'Client' }, …]} value={role} onChange={setRole} />
<SelectField label="Rôle de Jane Doe" options={…} compact hideLabel />   // dans un tableau
<MultiSelectField label="Rôles" options={…} value={roles} onChange={setRoles} allLabel="Tous les rôles" />
          `}</Code>
        </Block>

        <Block id="tableaux" title="Tableaux" description="En-tête teal en majuscules, lignes alternées blanc / gris clair, pleine largeur. Pas de défilement horizontal : sur mobile, les colonnes « secondary » passent en petit sous la première. La recherche partagée ignore accents et majuscules, et chaque mot doit correspondre.">
          <Stage label="Avec recherche">
            <TableDemo />
          </Stage>
          <Stage label="Vide">
            <Table columns={DEMO_COLUMNS} rows={[]} rowKey={(p) => p.id} emptyMessage="Aucun patient pour le moment." />
          </Stage>
          <Code>{`
import { Table, type TableColumn } from '../components/kineline'
import { matchesSearch } from '../utils/search'

const columns: TableColumn<UserAccount>[] = [
  { key: 'name', header: 'Nom', render: (u) => \`\${u.first_name} \${u.last_name}\` },
  { key: 'email', header: 'Email', secondary: true, render: (u) => u.email },   // sous le nom sur mobile
  { key: 'role', header: 'Rôle', className: 'w-56', render: (u) => <SelectField … /> },
]

const rows = users.filter((u) => matchesSearch([u.first_name, u.last_name, u.email], search))
<Table columns={columns} rows={rows} rowKey={(u) => u.id} caption="Comptes" emptyMessage="Aucun compte." />
          `}</Code>
        </Block>

        <Block id="chiffres" title="Chiffres clés" description="StatCard : un chiffre clé de tableau de bord. Une seule carte teal (mise en avant) par rangée, les autres en gris clair, dans une grille auto-fit qui passe à la ligne sur mobile.">
          <Stage label="Dans une grille">
            <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <StatCard tone="teal" label="Prochaine séance" value="18:30" hint="Aquabike" />
              <StatCard label="Séances aujourd'hui" value={4} hint="1 annulée" />
              <StatCard label="En chargement" value={null} />
              <StatCard label="Erreur" value="-" hint="Chargement impossible" />
            </div>
          </Stage>
          <Code>{`
import { StatCard } from '../components/kineline'

<section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
  <StatCard tone="teal" label="Prochaine séance" value="18:30" hint="Aquabike" />
  <StatCard label="Clients" value={clients} />   // null tant que ça charge -> « … »
</section>
          `}</Code>
        </Block>

        <Block id="headers" title="Headers" description="Logo à gauche, menu en majuscules à droite, sous-menus au survol, burger sous 900px. Deux tons : light (site public) et dark.">
          <div className="border border-kl-grey-200">
            <Header items={NAV} sticky={false} />
          </div>
          <div className="border border-kl-grey-200">
            <Header items={NAV} tone="dark" sticky={false} action={<Button size="sm">Mon espace</Button>} />
          </div>
          <Code>{`
import { Header, Button, type NavItem } from '../components/kineline'

const nav: NavItem[] = [
  { label: 'Aqualine', to: '/aqualine', children: [{ label: 'Aquabike', to: '/aquabike' }] },
  { label: 'Contact', to: '/contact' },
]

<Header items={nav} action={<Button size="sm" to="/reserver">Réserver</Button>} />
<Header items={nav} tone="dark" sticky={false} />
          `}</Code>
        </Block>

        <Block id="titres" title="Titres de section" description="Le grand mot en contour (display) est la signature du site. Highlight souligne un mot en lime.">
          <Stage sand>
            <SectionHeading display="Fullservice" title="Un spécialiste pour chaque pathologie">
              Nos kinésithérapeutes travaillent sur la récupération fonctionnelle et la prévention des récidives.
            </SectionHeading>
          </Stage>
          <Stage dark>
            <SectionHeading display="Uptodate" tone="dark" title={<>Une mise à jour <Highlight>régulière</Highlight></>} />
          </Stage>
          <Stage>
            <SectionHeading align="left" eyebrow="Localisation" title="Votre centre kinésithérapie sur Tubize" />
          </Stage>
          <Code>{`
import { SectionHeading, Highlight } from '../components/kineline'

<SectionHeading display="Fullservice" title="Un spécialiste pour chaque pathologie">
  Texte d'introduction…
</SectionHeading>

<SectionHeading tone="dark" title={<>Une mise à jour <Highlight>régulière</Highlight></>} />
          `}</Code>
        </Block>

        <Block id="hero" title="Hero" description="Bandeau d'accueil : bloc teal arrondi en bas, « K » en filigrane, CTA lime.">
          <div className="border border-kl-grey-200">
            <Hero title="Kineline" tagline="Lifeline to your vitality" actions={<Button size="lg">Nos services</Button>} />
          </div>
          <Code>{`
<Hero
  title="Kineline"
  tagline="Lifeline to your vitality"
  image="/photo.jpg"                 // optionnel
  actions={<Button size="lg" to="#services">Nos services</Button>}
/>
          `}</Code>
        </Block>

        <Block id="cartes" title="Cartes service" description="Trois tons : teal (par défaut), lime (mise en avant) et light (fond sable).">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            <ServiceCard title="Kinésithérapie" action={<Button variant="ghost" onDark arrow size="sm">Découvrir</Button>}>
              générale, sportive, post-opératoire
            </ServiceCard>
            <ServiceCard title="Aqualine" action={<Button variant="ghost" onDark arrow size="sm">Découvrir</Button>}>
              aquabike, aquagym, cours de natation
            </ServiceCard>
            <ServiceCard title="Podologie" tone="lime" action={<Button variant="secondary" size="sm">Découvrir</Button>}>
              soins, semelles
            </ServiceCard>
            <ServiceCard title="Ostéopathie" tone="light" action={<Button variant="ghost" arrow size="sm">Découvrir</Button>}>
              rééquilibrage, mobilisation
            </ServiceCard>
          </div>
          <Code>{`
<ServiceCard
  title="Aqualine"
  tone="teal"   // "teal" | "lime" | "light"
  action={<Button variant="ghost" onDark arrow size="sm" to="/aqualine">Découvrir</Button>}
>
  aquabike, aquagym, cours de natation
</ServiceCard>
          `}</Code>
        </Block>

        <Block id="footer" title="Footer" description="Fond teal foncé, logo blanc, colonnes libres. Les <strong> du contenu deviennent des intitulés lime.">
          <Code>{`
<Footer
  tagline="Centre paramédical sur Tubize."
  columns={[
    { title: 'Contact', content: <p><strong>Téléphone</strong>+32 (0)2 355 33 24</p> },
    { title: 'Navigation', links: [{ label: 'Accueil', to: '/' }] },
  ]}
  bottom="© Kineline"
/>
          `}</Code>
          <p className="font-semibold text-kl-teal">Exemple en bas de cette page ↓</p>
        </Block>
      </main>

      <Footer tagline="Centre paramédical sur Tubize." columns={FOOTER_COLUMNS} bottom="© Kineline · Centre paramédical" />
    </div>
  )
}
