import type { CertificateDecision, CertificateStatus, MedicalCertificate } from '../types/certificate'
import { apiFetch, apiFetchBlob } from './apiClient'

/** Taille maximale acceptée par le backend : 5 Mo. */
const MAX_CERTIFICATE_SIZE = 5 * 1024 * 1024

/** Types de fichiers acceptés par le backend (il vérifie aussi le contenu du fichier). */
const CERTIFICATE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const

/**
 * POST /api/certificates (multipart) : le client envoie un certificat pour une de ses réservations.
 * La réservation est annulée tout de suite (même hors délai) et le crédit d'abonnement est rendu.
 * Fichier refusé (format, taille) -> 422 ; réservation déjà annulée -> 400 ;
 * réservation d'un autre -> 403 ; certificat déjà envoyé -> 409.
 */
async function uploadCertificate(reservationId: string, file: File): Promise<MedicalCertificate> {
    const form = new FormData()
    form.append('reservation_id', reservationId)
    form.append('file', file)
    return apiFetch<MedicalCertificate>('/certificates', { method: 'POST', body: form })
}

/** GET /api/certificates (admin) : tous les certificats, ou ceux d'un statut, les plus récents d'abord. */
async function getCertificates(status?: CertificateStatus): Promise<MedicalCertificate[]> {
    return apiFetch<MedicalCertificate[]>(status ? `/certificates?status=${status}` : '/certificates')
}

/** GET /api/certificates/:id/file (admin) : le fichier du certificat. */
async function getCertificateFile(id: string): Promise<Blob> {
    return apiFetchBlob(`/certificates/${id}/file`)
}

/**
 * PATCH /api/certificates/:id (admin) : accepte ou refuse un certificat en attente.
 * REJECTED : la réservation redevient confirmée et le crédit est repris.
 * Déjà vérifié -> 400 ; le client a réservé à nouveau la séance -> 409.
 */
async function reviewCertificate(id: string, status: CertificateDecision): Promise<MedicalCertificate> {
    return apiFetch<MedicalCertificate>(`/certificates/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
    })
}

export {
    CERTIFICATE_TYPES,
    MAX_CERTIFICATE_SIZE,
    getCertificateFile,
    getCertificates,
    reviewCertificate,
    uploadCertificate,
}
