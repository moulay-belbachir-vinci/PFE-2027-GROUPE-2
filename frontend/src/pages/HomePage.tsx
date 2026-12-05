import { useEffect, useState } from 'react'
import type { HealthStatus } from '../models/HealthStatus'
import { fetchHealth } from '../services/health'

const HomePage = () => {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState('')

  const initHealth = async () => {
    try {
      const health = await fetchHealth()
      setHealth(health)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'API injoignable')
    }
  }

  useEffect(() => {
    initHealth()
  }, [])

  return (
    <>
      <h2>État de la connexion</h2>
      {error && <p>{error}</p>}
      {!error && <p>{health ? `API : ${health.api} · Base de données : ${health.db}` : 'Connexion à l’API…'}</p>}
    </>
  )
}

export default HomePage
