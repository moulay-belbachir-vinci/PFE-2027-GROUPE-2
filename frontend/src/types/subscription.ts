/** Valeurs de `Subscription.status` (mêmes que l'enum `SubscriptionStatus` du backend). */
type SubscriptionStatus = 'pending_activation' | 'active' | 'ended'

/** Un abonnement tel que renvoyé par GET /api/subscriptions/me. */
interface Subscription {
    id: string;
    user_id: string;
    formula_id: string;
    /** Un abonnement ne vaut que pour une activité (Aquabike, Aquagym ou Aquapower) */
    activity_id: string;
    price_paid_cents: number;
    /** Crédits restants ; `null` = illimité (abonnement annuel) */
    remaining_sessions: number | null;
    /** Format "AAAA-MM-JJ" ; `null` tant que l'abonnement n'est pas activé */
    start_date: string | null;
    end_date: string | null;
    status: SubscriptionStatus;
    created_at: string;
    /** Nom de l'activité (ex. "Aquagym"), renvoyé par le backend pour l'affichage */
    activity_name: string;
    /** Description de la formule achetée (ex. "10 séances (12 semaines)") */
    formula_description: string;
}

export type { Subscription, SubscriptionStatus }
