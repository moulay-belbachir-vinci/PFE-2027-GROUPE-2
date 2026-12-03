import type { Horaire } from '../models/Horaire'

export const fetchHoraires = async (): Promise<Horaire[]> => {
  const res = await fetch('/api/horaires')
  if (!res.ok) throw new Error('Impossible de récupérer les horaires')
  return res.json()
}
