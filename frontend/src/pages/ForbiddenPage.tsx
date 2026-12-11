import { Button } from '../components/kineline'

// Affichée par <ProtectedRoute> quand le rôle de l'utilisateur ne suffit pas (HTTP 403)
const ForbiddenPage = () => (
  <main className="mx-auto flex max-w-xl flex-col items-start gap-6 px-6 py-16">
    <p className="text-outline m-0 text-8xl leading-none font-extrabold [--outline:var(--color-kl-teal)]">403</p>
    <h1 className="text-4xl">Accès refusé</h1>
    <p className="m-0">Vous n'avez pas les droits nécessaires pour voir cette page.</p>
    <Button to="/" variant="secondary" arrow>
      Retour à l'accueil
    </Button>
  </main>
)

export default ForbiddenPage
