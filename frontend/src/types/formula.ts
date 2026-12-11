/** Une formule d'abonnement en vente (GET /api/activities/:id/formulas). */
interface Formula {
    id: string;
    activity_id: string;
    description: string;
    session_count: number;
    price_cents: number;
    active: boolean;
    /** Durée telle que PostgreSQL l'écrit : "84 days", "5 mons", "1 year" (voir utils/validity.ts) */
    validity: string;
}

/** Le prix d'une séance à l'unité pour une activité (GET /api/single-session-prices). */
interface SingleSessionPrice {
    activity_id: string;
    activity_name: string;
    /** null = pas de séance à l'unité pour cette activité */
    price_cents: number | null;
}

/** Ce que l'admin saisit pour créer ou modifier une formule. */
interface FormulaInput {
    description: string;
    session_count: number;
    price_cents: number;
    /** "15 weeks", "6 months", "1 year" */
    validity: string;
}

export type { Formula, FormulaInput, SingleSessionPrice }

