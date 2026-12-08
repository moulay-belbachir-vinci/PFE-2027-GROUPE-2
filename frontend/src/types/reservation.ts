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

export type { Reservation, ReservationStatus }
