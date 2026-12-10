/** Une formule d'abonnement en vente (GET /api/activities/:id/formulas). */
interface Formula {
    id: string;
    activity_id: string;
    description: string;
    session_count: number;
    price_cents: number;
    active: boolean;
}

export type { Formula }