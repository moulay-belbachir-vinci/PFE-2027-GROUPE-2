/** Valeurs de `Reservation.status` (mêmes que le backend). */
type ReservationStatus = 'CONFIRMED' | 'CANCELED'

/** Une réservation telle que renvoyée par GET /api/reservations/me, avec les infos de sa séance. */
interface Reservation {
    id: string;
    user_id: string;
    session_id: string;
    /** true = payée avec un crédit d'abonnement, false = à l'unité */
    with_subscription: boolean;
    status: ReservationStatus;
    created_at: string;
    activity_name: string;
    /** Date et heure locales, sans fuseau (ex. "2026-12-10T18:00:00") */
    start_datetime: string;
    end_datetime: string;
}

/** Un inscrit à une séance, tel que renvoyé par GET /api/reservations/session/:session_id (admin). */
interface Participant {
    /** L'id de sa réservation : c'est elle qu'on annule pour le retirer de la séance */
    reservation_id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    email: string;
    with_subscription: boolean;
    /** true si la séance à l'unité est déjà payée (espèces ou en ligne) */
    paid: boolean;
}

/** Réponse de DELETE /api/reservations/session/:session_id (l'admin annule une séance). */
interface CanceledSession {
    /** Nombre de réservations annulées en même temps que la séance */
    canceled_reservations: number;
}

export type { Reservation, ReservationStatus, Participant, CanceledSession }
