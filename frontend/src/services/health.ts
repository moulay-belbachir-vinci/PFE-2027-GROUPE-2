import type { HealthStatus } from '../models/HealthStatus'

export const fetchHealth = async (): Promise<HealthStatus> => {
  const res = await fetch('/api/health')
  if (!res.ok) throw new Error('API injoignable')
  return res.json()
}
