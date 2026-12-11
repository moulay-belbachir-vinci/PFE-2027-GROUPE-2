import { useOutletContext } from 'react-router-dom'

import ChangePasswordForm from '../components/ChangePasswordForm'
import { SectionHeading, TextField } from '../components/kineline'
import { ROLE_LABELS } from '../types/auth'
import type { Context } from '../types/context'

// Page de profil (/profil) : tout utilisateur connecté (client, étudiant, admin).
// Les infos du compte (lecture seule) et le changement de mot de passe.
const ProfilePage = () => {
  const { user } = useOutletContext<Context>()
  // <ProtectedRoute> ne rend la page que si quelqu'un est connecté
  if (!user) return null

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Mon compte</span>
        <h1 className="m-0 text-4xl">Mon profil</h1>
        <p className="m-0">Vos informations de connexion et votre mot de passe.</p>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="profile-info" className="flex flex-col gap-6 border-l-6 border-kl-teal bg-kl-grey-100 p-6">
          <SectionHeading align="left" eyebrow="Compte" title={<span id="profile-info">Mes informations</span>}>
            Pour modifier votre nom ou votre adresse e-mail, contactez l'accueil.
          </SectionHeading>
          {/* readOnly : affichées comme les champs du site, mais non modifiables ici */}
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Prénom" value={user.first_name} readOnly />
            <TextField label="Nom" value={user.last_name} readOnly />
            <TextField label="Adresse e-mail" type="email" value={user.email} readOnly className="sm:col-span-2" />
            {/* le rôle est grisé (disabled) : l'utilisateur ne peut pas le changer */}
            <TextField label="Rôle" value={ROLE_LABELS[user.role]} disabled />
          </div>
        </section>

        <section aria-labelledby="profile-password" className="flex flex-col gap-6 border-l-6 border-kl-teal bg-kl-grey-100 p-6">
          <SectionHeading align="left" eyebrow="Sécurité" title={<span id="profile-password">Changer mon mot de passe</span>}>
            Vous êtes connecté : modifiez votre mot de passe directement, sans vérification par e-mail.
          </SectionHeading>
          <ChangePasswordForm />
        </section>
      </div>
    </main>
  )
}

export default ProfilePage
