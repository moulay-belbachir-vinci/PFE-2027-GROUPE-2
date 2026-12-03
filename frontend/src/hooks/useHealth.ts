import { useEffect, useState } from 'react'
import type { HealthStatus } from '../models/HealthStatus'
import { fetchHealth } from '../services/health'

export const useHealth = () => {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch((err: Error) => setError(err.message))
  }, [])

  return { health, error }
}
