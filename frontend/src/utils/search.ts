/** Minuscules et sans accents : « Élodie » et « elodie » se retrouvent. */
export const normalize = (text: string) =>
  text
    .normalize('NFD') // sépare chaque lettre de son accent (é -> e + ´)
    .replace(/\p{Diacritic}/gu, '') // puis retire les accents
    .toLowerCase()

/**
 * Vrai si CHAQUE mot cherché apparaît dans au moins un des champs (accents et casse ignorés).
 * Une recherche vide correspond à tout.
 *
 * matchesSearch(['Élodie', 'Martin', 'elodie@kineline.be'], 'martin elo') // true
 */
export function matchesSearch(fields: readonly string[], search: string): boolean {
  const haystack = normalize(fields.join(' '))
  return normalize(search)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}
