import { describe, expect, it } from 'vitest'

import { certificate } from '../test/certificateFixture'
import { mockFetch, sentHeaders } from '../test/mockFetch'
import { ApiError } from './apiClient'
import { getCertificateFile, getCertificates, reviewCertificate, uploadCertificate } from './certificates'
import { setToken } from './tokenStorage'

describe('uploadCertificate', () => {
  it('envoie la réservation et le fichier en multipart, sans Content-Type JSON', async () => {
    setToken('abc.def.ghi')
    const created = certificate()
    const fetchMock = mockFetch(201, created)
    const file = new File(['%PDF-1.4'], 'certif.pdf', { type: 'application/pdf' })

    await expect(uploadCertificate('r1', file)).resolves.toEqual(created)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/certificates')
    expect(init?.method).toBe('POST')
    const body = init?.body as FormData
    expect(body.get('reservation_id')).toBe('r1')
    expect((body.get('file') as File).name).toBe('certif.pdf')
    // le navigateur doit pouvoir mettre lui-même "multipart/form-data; boundary=…"
    expect(sentHeaders(fetchMock).get('Content-Type')).toBeNull()
    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })

  it('lève une ApiError avec le message du backend', async () => {
    mockFetch(409, { code: 'conflict', message: 'Un certificat a déjà été déposé pour cette réservation' })

    await expect(uploadCertificate('r1', new File(['x'], 'x.pdf'))).rejects.toEqual(
      new ApiError(409, 'conflict', 'Un certificat a déjà été déposé pour cette réservation'),
    )
  })
})

describe('getCertificates', () => {
  it('appelle GET /api/certificates sans filtre', async () => {
    const fetchMock = mockFetch(200, [])
    await getCertificates()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/certificates')
  })

  it('filtre par statut', async () => {
    const fetchMock = mockFetch(200, [])
    await getCertificates('PENDING')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/certificates?status=PENDING')
  })
})

describe('getCertificateFile', () => {
  it('renvoie le fichier brut', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, 'contenu')

    const blob = await getCertificateFile('c1')

    expect(fetchMock.mock.calls[0][0]).toBe('/api/certificates/c1/file')
    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
    expect(await blob.text()).toBe('"contenu"')
  })

  it('lève une ApiError si le certificat est introuvable', async () => {
    mockFetch(404, { code: 'not_found', message: 'Certificat introuvable' })
    await expect(getCertificateFile('c1')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('reviewCertificate', () => {
  it('envoie la décision en PATCH', async () => {
    const fetchMock = mockFetch(200, certificate({ status: 'REJECTED' }))

    await reviewCertificate('c1', 'REJECTED')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/certificates/c1')
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(init?.body as string)).toEqual({ status: 'REJECTED' })
  })
})
