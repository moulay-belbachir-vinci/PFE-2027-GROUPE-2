import type { MedicalCertificate } from '../types/certificate'

/** Un certificat de test ; les champs donnés remplacent les valeurs par défaut. */
function certificate(overrides: Partial<MedicalCertificate> = {}): MedicalCertificate {
  return {
    id: crypto.randomUUID(),
    reservation_id: '0190a7c2-0000-7000-8000-00000000000b',
    user_id: '0190a7c2-0000-7000-8000-000000000001',
    file_name: 'certificat.pdf',
    content_type: 'application/pdf',
    size_bytes: 12_345,
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    created_at: '2026-12-09T10:00:00Z',
    first_name: 'Jane',
    last_name: 'Doe',
    email: 'jane@kineline.be',
    session_id: '0190a7c2-0000-7000-8000-00000000000a',
    activity_name: 'Aquabike',
    start_datetime: '2026-12-10T18:30:00',
    end_datetime: '2026-12-10T19:15:00',
    ...overrides,
  }
}

export { certificate }
