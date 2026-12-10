/** Valeurs de `MedicalCertificate.status` (mêmes que le backend). */
type CertificateStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

/** Décision de l'admin : un certificat vérifié ne revient jamais à PENDING. */
type CertificateDecision = Exclude<CertificateStatus, 'PENDING'>

/** Un certificat médical tel que renvoyé par l'API, avec le client et la séance concernés. */
interface MedicalCertificate {
    id: string;
    reservation_id: string;
    user_id: string;
    /** Nom d'origine du fichier (ex. "certificat.pdf") */
    file_name: string;
    content_type: string;
    size_bytes: number;
    status: CertificateStatus;
    reviewed_by: string | null;
    reviewed_at: string | null;
    created_at: string;
    first_name: string;
    last_name: string;
    email: string;
    session_id: string;
    activity_name: string;
    /** Date et heure locales, sans fuseau (ex. "2026-12-10T18:00:00") */
    start_datetime: string;
    end_datetime: string;
}

export type { CertificateDecision, CertificateStatus, MedicalCertificate }
