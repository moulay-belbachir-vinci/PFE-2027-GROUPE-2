import type { HealthStatus } from '../models/HealthStatus'
import { apiFetch } from './apiClient'

export const fetchHealth = async (): Promise<HealthStatus> => {
  try {
    return await apiFetch<HealthStatus>('/health')
  } catch {
    throw new Error('API injoignable')
  }
}
