type ValidityUnit = 'weeks' | 'months' | 'years'

interface Validity {
    amount: number;
    unit: ValidityUnit;
}

/** "84 days" -> 12 semaines, "5 mons" -> 5 mois, "1 year" -> 1 an (format renvoyé par PostgreSQL). */
export function parseValidity(text: string): Validity {
    const [value, unit] = text.split(' ')
    const amount = Number(value)
    if (unit.startsWith('year')) return { amount, unit: 'years' }
    if (unit.startsWith('mon')) return { amount, unit: 'months' }
    return { amount: Math.round(amount / 7), unit: 'weeks' } // "days" : les formules se comptent en semaines
}

/** { amount: 15, unit: 'weeks' } -> "15 weeks" (format attendu par le backend). */
export const formatValidityInput = ({ amount, unit }: Validity) => `${amount} ${unit}`

/** Pour l'affichage : "15 semaines", "1 an", "6 mois". */
export function validityLabel({ amount, unit }: Validity): string {
    if (unit === 'years') return `${amount} an${amount > 1 ? 's' : ''}`
    if (unit === 'months') return `${amount} mois`
    return `${amount} semaine${amount > 1 ? 's' : ''}`
}

export type { Validity, ValidityUnit }