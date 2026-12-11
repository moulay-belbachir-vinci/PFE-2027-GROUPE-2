import { useOutletContext } from 'react-router-dom'

import {
  Button,
  FeatureBlock,
  Footer,
  Hero,
  Highlight,
  Logo,
  SectionHeading,
  ServiceCard,
  type FooterColumn,
} from '../components/kineline'
import type { User } from '../types/auth'
import type { Context } from '../types/context'

// Accueil (/) : la partie vitrine du site, inspirée de kineline.be.
// Visible par tout le monde, connecté ou non : on ne redirige jamais vers la plateforme.
// Seuls quelques boutons changent selon la session (bandeau de bienvenue, CTA du hero).
// Les photos viennent de kineline.be (public/images/kineline).

/** Dossier des photos reprises de kineline.be */
const IMG = '/images/kineline'

const SERVICES = [
  { title: 'Kinésithérapie', text: 'générale, sportive, post-opératoire', image: `${IMG}/service-kinesitherapie.jpg` },
  { title: 'Aqualine', text: 'aquabike, aquagym, cours de natation', image: `${IMG}/service-aqualine.jpg` },
  { title: 'Podologie', text: 'soins, semelles', image: `${IMG}/service-podologie.jpg` },
  { title: 'Ostéopathie', text: 'rééquilibrage, mobilisation', image: `${IMG}/service-osteopathie.jpg` },
]

const SPECIALTIES = [
  { title: 'Kinésithérapie du sport', text: 'Soin des blessures, renforcement, prévention et retour à l’activité.' },
  { title: 'Orthopédie et analyse de la marche', text: 'Bilan biomécanique et semelles faites sur mesure.' },
  { title: 'Kinésithérapie spécialisée', text: 'Uro-gynécologique, respiratoire, vestibulaire, pré et postnatale.' },
  { title: 'Drainage lymphatique manuel', text: 'Meilleure circulation et récupération après une opération.' },
]

const OFFERS = [
  {
    display: 'Natation',
    title: 'École de natation',
    text: 'Avec notre partenaire, des cours collectifs ou individuels dès 4 ans pour que votre enfant prenne confiance et s’épanouisse dans l’eau.',
    image: `${IMG}/offre-natation.jpg`,
    imageAlt: 'Cours de natation pour enfants dans la piscine du centre',
  },
  {
    display: 'Aquafitness',
    title: 'Découvrez l’offre Aqualine',
    text: 'Aquafitness, aquabike, aquapower… Des cours collectifs dynamiques et intenses, en profitant des bienfaits du milieu aquatique.',
    image: `${IMG}/offre-aquafitness.jpg`,
    imageAlt: 'Cours d’aquafitness avec des frites et des haltères en mousse',
  },
  {
    display: 'Podologie',
    title: 'Pieds comme moteurs',
    text: 'Nos podologues prennent en charge tout ce qui touche à la structure, aux fonctions et aux pathologies du pied.',
    image: `${IMG}/offre-podologie.jpg`,
    imageAlt: 'Pieds nus marchant sur le sol',
  },
]

const FIGURES = [
  { value: '2006', label: 'Votre centre depuis' },
  { value: '2', label: 'Sites de consultation' },
  { value: '500 m²', label: 'D’infrastructure moderne' },
]

const LOCATIONS = [
  {
    name: 'Centre Kineline',
    address: 'Rue du Boulet 9, 1480 Tubize',
    image: `${IMG}/lieu-boulet.jpg`,
    imageAlt: 'Façade du centre Kineline, rue du Boulet',
  },
  {
    name: 'Stade Leburton',
    address: 'Allée des Sports 5, 1480 Tubize',
    image: `${IMG}/lieu-stade-leburton.jpg`,
    imageAlt: 'Entrée du stade Leburton',
  },
]

const mapsUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Nous trouver',
    content: (
      <p>
        <strong>Adresses</strong>
        Rue du Boulet 9 – 1480 Tubize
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
      { label: 'Activités', to: '/activities' },
      { label: 'Planning', to: '/planning' },
    ],
  },
]

/** Lien principal vers la plateforme selon le rôle (pour le hero et le bandeau de bienvenue). */
function platformLink(user: User): { label: string; to: string } {
  switch (user.role) {
    case 'client':
      return { label: 'Mes séances', to: '/mes-seances' }
    case 'student':
      return { label: 'Espace étudiant', to: '/etudiant' }
    case 'admin':
      return { label: 'Administration', to: '/admin' }
  }
}

/** Bandeau sous le hero : bienvenue si connecté, invitation à se connecter sinon. */
const WelcomeBanner = ({ user }: { user: User | null }) => (
  <section className="mx-auto w-full max-w-kl px-6">
    <div className="flex flex-col gap-4 border-l-6 border-kl-lime-strong bg-kl-sand px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
      {user ? (
        <>
          <p className="m-0 text-kl-grey-900">
            <span className="font-bold text-kl-teal">Bonjour {user.first_name},</span> ravi de vous revoir. Retrouvez
            vos réservations et votre espace depuis le bouton profil.
          </p>
          <Button size="sm" variant="secondary" arrow to={platformLink(user).to} className="shrink-0">
            {platformLink(user).label}
          </Button>
        </>
      ) : (
        <>
          <p className="m-0 text-kl-grey-900">
            <span className="font-bold text-kl-teal">Déjà patient ?</span> Connectez-vous pour réserver une séance et
            suivre vos rendez-vous.
          </p>
          <Button size="sm" variant="outline" to="/login" className="shrink-0">
            Se connecter
          </Button>
        </>
      )}
    </div>
  </section>
)

const HomePage = () => {
  const { user } = useOutletContext<Context>()

  return (
    <>
      <main className="flex flex-col gap-24">
        <div className="flex flex-col gap-8">
          <Hero
            title="Kineline"
            tagline="Lifeline to your vitality"
            cutout={`${IMG}/hero-banner.png`}
            actions={
              <>
                <Button size="lg" href="#services">
                  Nos services
                </Button>
                {user ? (
                  <Button size="lg" variant="outline" onDark to={platformLink(user).to}>
                    {platformLink(user).label}
                  </Button>
                ) : (
                  <Button size="lg" variant="outline" onDark to="/planning">
                    Voir le planning
                  </Button>
                )}
              </>
            }
          />
          <WelcomeBanner user={user} />
        </div>

        {/* Présentation + services */}
        <section id="services" className="mx-auto flex w-full max-w-kl scroll-mt-24 flex-col gap-12 px-6">
          <SectionHeading
            eyebrow="Nos services"
            title={
              <>
                Un centre de kinésithérapie sur Tubize pour une prise en charge <Highlight>complète</Highlight>
              </>
            }
          >
            <p className="m-0">
              Depuis 2006, Kineline accompagne ses patients à Tubize avec une approche globale et personnalisée.
              Notre infrastructure de 500 m² réunit plusieurs cabinets de kinésithérapie, une piscine thérapeutique et
              un cabinet de podologie : toute votre prise en charge se fait au même endroit.
            </p>
          </SectionHeading>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((service) => (
              <ServiceCard
                key={service.title}
                title={service.title}
                image={service.image}
                to="/activities"
              >
                {service.text}
              </ServiceCard>
            ))}
          </div>
        </section>

        {/* Philosophie */}
        <section className="bg-kl-teal">
          <div className="mx-auto grid max-w-kl items-center gap-10 px-6 py-20 lg:grid-cols-2">
          <SectionHeading
            tone="dark"
            align="left"
            eyebrow="Philosophie"
            title={
              <>
                Notre philosophie : une approche <Highlight>globale</Highlight>
              </>
            }
          >
            <p className="m-0">
              Le mouvement est au cœur du bien-être. Nos kinésithérapeutes ne s’arrêtent pas à la zone douloureuse :
              ils observent toute la chaîne musculaire, la posture et la façon de bouger pour traiter la cause du
              problème, et pas seulement ses symptômes. Chaque programme de rééducation est personnalisé, progressif
              et adapté à vos objectifs.
            </p>
          </SectionHeading>
          <img
            src={`${IMG}/philosophie.jpg`}
            alt="Cours d’aquagym dans la piscine du centre Kineline"
            loading="lazy"
            className="aspect-square w-full object-cover"
          />
          </div>
        </section>

        {/* Fullservice */}
        <section className="mx-auto flex w-full max-w-kl flex-col gap-12 px-6">
          <SectionHeading
            display="Fullservice"
            title={
              <>
                Un spécialiste pour <Highlight>chaque</Highlight> pathologie
              </>
            }
          >
            <p className="m-0">
              Récupération fonctionnelle, correction des déséquilibres musculaires, prévention des récidives : que
              vous soyez sportif, sédentaire ou en convalescence, chaque séance s’adapte à vos besoins.
            </p>
          </SectionHeading>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SPECIALTIES.map((specialty) => (
              <ServiceCard key={specialty.title} title={specialty.title} tone="light">
                {specialty.text}
              </ServiceCard>
            ))}
          </div>
        </section>

        {/* Uptodate */}
        <section className="bg-kl-teal-dark px-6 py-20">
          <SectionHeading
            display="Uptodate"
            tone="dark"
            title={
              <>
                Une mise à jour <Highlight>régulière</Highlight>
              </>
            }
          >
            <p className="m-0">
              Notre équipe se forme en continu. Vous êtes rééduqué selon les dernières études et avec du matériel
              performant : c’est ce qui fait de Kineline un centre innovant au service de ses patients.
            </p>
          </SectionHeading>
        </section>

        {/* Offres : blocs photo + texte en alternance, sur fond teal avec le « K » en filigrane */}
        <section className="relative overflow-hidden bg-kl-teal">
          <Logo
            variant="mark"
            tone="current"
            title=""
            className="pointer-events-none absolute top-1/2 -left-1/4 h-[110%] -translate-y-1/2 text-kl-teal-dark opacity-55"
          />
          <div className="relative mx-auto flex max-w-kl flex-col gap-20 px-6 py-20">
            {OFFERS.map((offer, index) => (
              <FeatureBlock
                key={offer.title}
                image={offer.image}
                imageAlt={offer.imageAlt}
                display={offer.display}
                title={offer.title}
                reverse={index % 2 === 1}
                action={
                  <Button variant="ghost" onDark arrow to="/activities">
                    Découvrir
                  </Button>
                }
              >
                <p className="m-0">{offer.text}</p>
              </FeatureBlock>
            ))}
          </div>
        </section>

        {/* Chiffres */}
        <section className="mx-auto grid w-full max-w-kl grid-cols-1 gap-10 px-6 sm:grid-cols-3">
          {FIGURES.map((figure) => (
            <div key={figure.label} className="flex flex-col items-center gap-2 text-center">
              <span className="text-outline text-[clamp(48px,7vw,80px)] leading-none font-extrabold [--outline:var(--color-kl-teal)]">
                {figure.value}
              </span>
              <span className="text-[13px] font-bold tracking-wide text-kl-teal uppercase">{figure.label}</span>
            </div>
          ))}
        </section>

        {/* Localisation : les deux lieux de part et d'autre du logo */}
        <section className="bg-kl-teal">
          <div className="mx-auto flex w-full max-w-kl flex-col gap-12 px-6 py-20">
            <SectionHeading tone="dark" eyebrow="Localisation" title="Votre centre de kinésithérapie sur Tubize" />
            <div className="grid items-center gap-10 md:grid-cols-[1fr_auto_1fr]">
              {LOCATIONS.map((location, index) => (
                <div key={location.name} className={index === 1 ? 'md:order-3' : undefined}>
                  <figure className="m-0 flex flex-col gap-3">
                    <img src={location.image} alt={location.imageAlt} loading="lazy" className="aspect-square w-full object-cover" />
                    <figcaption className="flex flex-col items-start gap-1">
                      <h3 className="text-xl text-white">{location.name}</h3>
                      <p className="m-0 text-white/85">{location.address}</p>
                      <Button variant="ghost" onDark arrow size="sm" href={mapsUrl(location.address)} target="_blank" rel="noreferrer">
                        Voir l’itinéraire
                      </Button>
                    </figcaption>
                  </figure>
                </div>
              ))}
              <Logo tone="white" height={52} className="mx-auto hidden md:order-2 md:block" />
            </div>
          </div>
        </section>
      </main>

      <Footer tagline="Centre de kinésithérapie sur Tubize." columns={FOOTER_COLUMNS} bottom="© Kineline · Centre paramédical" />
    </>
  )
}

export default HomePage
