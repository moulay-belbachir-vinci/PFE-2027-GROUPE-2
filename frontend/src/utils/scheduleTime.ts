/** "18:30" ou "18:30:00" -> 1110 (minutes depuis minuit) */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
