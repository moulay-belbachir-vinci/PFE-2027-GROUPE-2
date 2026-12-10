import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { ApiError } from '../services/apiClient'
import { CERTIFICATE_TYPES, MAX_CERTIFICATE_SIZE, uploadCertificate } from '../services/certificates'
import type { MedicalCertificate } from '../types/certificate'
import type { Reservation } from '../types/reservation'
import { formatDay, formatTime } from '../utils/reservation'
import { Button } from './kineline'

interface Props {
  /** La réservation dont le client justifie l'absence */
  reservation: Reservation
  /** Appelé quand le backend a accepté le certificat (la réservation est alors annulée) */
  onUploaded: (certificate: MedicalCertificate) => void
  onClose: () => void
}

/**
 * Vérifie le fichier avant l'envoi, pour un message immédiat.
 * Le backend refait la vérification (et regarde le contenu, pas seulement le type annoncé).
 */
function checkFile(file: File | null): string {
  if (!file) return 'Choisissez un fichier.'
  if (!(CERTIFICATE_TYPES as readonly string[]).includes(file.type)) return 'Formats acceptés : PDF, JPEG ou PNG.'
  if (file.size === 0) return 'Le fichier est vide.'
  if (file.size > MAX_CERTIFICATE_SIZE) return 'Le fichier dépasse 5 Mo.'
  return ''
}

function uploadErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // 400 / 409 / 422 : le backend explique en une phrase (« Le fichier dépasse 5 Mo »…)
    if ([400, 409, 422].includes(error.status)) return `${error.message}.`
    if (error.status === 403) return "Cette réservation n'est pas la vôtre."
    if (error.status === 404) return "Cette réservation n'existe plus."
  }
  return 'Envoi impossible pour le moment, réessayez plus tard.'
}

/**
 * Formulaire « Justifier mon absence » : le client envoie un certificat médical pour une séance
 * qu'il ne peut plus annuler normalement. La séance est annulée dès l'envoi.
 */
const CertificateUploadForm = ({ reservation, onUploaded, onClose }: Props) => {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  // le formulaire s'ouvre sous les yeux de l'utilisateur (et des lecteurs d'écran)
  useEffect(() => {
    titleRef.current?.scrollIntoView?.({ block: 'center' })
    titleRef.current?.focus()
  }, [reservation.id])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = checkFile(file)
    setError(problem)
    if (problem || !file) return

    setSending(true)
    try {
      onUploaded(await uploadCertificate(reservation.id, file))
    } catch (error) {
      setError(uploadErrorMessage(error))
    } finally {
      setSending(false)
    }
  }

  const session = `${reservation.activity_name} du ${formatDay(reservation.start_datetime)}, ${formatTime(
    reservation.start_datetime,
  )} - ${formatTime(reservation.end_datetime)}`

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="flex flex-col gap-4 border-l-6 border-kl-lime bg-kl-sand px-6 py-5"
    >
      <h2 id={`${inputId}-title`} ref={titleRef} tabIndex={-1} className="m-0 text-[23px] outline-none">
        Justifier mon absence
      </h2>
      <p className="m-0">
        Séance : <strong>{session}</strong>
      </p>
      <p className="m-0 text-sm">
        Envoyez votre certificat médical : la séance est annulée tout de suite, même si le délai d'annulation est
        dépassé
        {reservation.with_subscription ? ', et elle est rendue à votre abonnement' : ''}. Kineline vérifiera le
        document ; s'il n'est pas valable, la réservation sera rétablie.
      </p>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={inputId} className="text-[13px] font-bold tracking-wide text-kl-teal uppercase">
            Certificat (PDF, JPEG ou PNG, 5 Mo max)
          </label>
          <input
            id={inputId}
            type="file"
            accept={CERTIFICATE_TYPES.join(',')}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            disabled={sending}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null)
              setError('')
            }}
            className="border-2 border-kl-teal bg-white text-sm text-kl-grey-900 file:mr-4 file:cursor-pointer file:border-0 file:bg-kl-teal file:px-4 file:py-3 file:font-bold file:text-white file:uppercase hover:file:bg-kl-teal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-kl-lime-strong"
          />
          {error && (
            <p id={errorId} role="alert" className="m-0 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="secondary" disabled={sending}>
            {sending ? 'Envoi…' : 'Envoyer le certificat'}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={sending}>
            Fermer
          </Button>
        </div>
      </form>
    </section>
  )
}

export default CertificateUploadForm
