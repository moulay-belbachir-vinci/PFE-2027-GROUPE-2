import { useEffect, useState } from 'react'
import type { Horaire } from '../models/Horaire'
import { fetchHoraires } from '../services/horaires'

export const useHoraires = () => {
  const [horaires, setHoraires] = useState<Horaire[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchHoraires()
      .then(setHoraires)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  return { horaires, loading, error }
}
