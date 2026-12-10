/** Une formule d'abonnement d'une activité (GET /api/activities/:id/formulas). */
export interface Formula {
  id: string
  activity_id: string
  /** Ex. « 10 séances (5 semaines) », « Abonnement annuel » */
  description: string
  /** Nombre de séances ; `null` = illimité (abonnement annuel) */
  session_count: number | null
  price_cents: number
  active: boolean
}
