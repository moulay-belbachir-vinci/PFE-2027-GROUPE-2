import { Button } from '../components/kineline'

// Affichée pour toute URL inconnue (route "*" dans main.tsx), sur le modèle de ForbiddenPage (403).
const NotFoundPage = () => (
  <main className="mx-auto flex max-w-xl flex-col items-start gap-6 px-6 py-16">
    <p className="text-outline m-0 text-8xl leading-none font-extrabold [--outline:var(--color-kl-teal)]">404</p>
    <h1 className="text-4xl">Page introuvable</h1>
    <p className="m-0">Cette page n'existe pas ou a été déplacée. Vérifiez l'adresse, ou repartez de l'accueil.</p>
    <Button to="/" variant="secondary" arrow>
      Retour à l'accueil
    </Button>
  </main>
)

export default NotFoundPage
