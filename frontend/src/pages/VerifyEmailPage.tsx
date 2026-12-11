import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { ApiError } from '../services/apiClient'
import { verifyEmail } from '../services/auth'

type Status = 'loading' | 'success' | 'error'

/**
 * Page ouverte depuis le lien de l'e-mail d'inscription : /confirmer-email?token=...
 * Envoie le jeton au backend dès l'ouverture et affiche le résultat.
 */
const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [status, setStatus] = useState<Status>(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? '' : 'Lien de confirmation incomplet.')
  // StrictMode lance les effets deux fois en dev : le 2e appel échouerait (jeton déjà consommé)
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true

    verifyEmail(token)
      .then((response) => {
        setStatus('success')
        setMessage(response.message)
      })
      .catch((err: unknown) => {
        setStatus('error')
        setMessage(
          err instanceof ApiError && err.status === 400
            ? err.message
            : 'Confirmation impossible pour le moment, réessayez plus tard.',
        )
      })
  }, [token])

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <h1 className="text-4xl">Confirmation de l'e-mail</h1>

      {status === 'loading' && <p className="m-0">Confirmation en cours…</p>}

      {status === 'success' && (
        <p className="m-0 border-l-6 border-kl-teal bg-kl-grey-100 px-4 py-3 font-medium text-kl-teal">
          {message}
        </p>
      )}

      {status === 'error' && (
        <div className="flex flex-col gap-4">
          <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
            {message}
          </p>
          <p className="m-0 text-sm">
            Le lien a peut-être expiré : connectez-vous pour en recevoir un nouveau.
          </p>
        </div>
      )}

      {status !== 'loading' && (
        <Link
          to="/login"
          className="text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark"
        >
          Aller à la connexion
        </Link>
      )}
    </main>
  )
}

export default VerifyEmailPage
