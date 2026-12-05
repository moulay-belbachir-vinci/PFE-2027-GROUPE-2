/** Même minimum que le backend (MIN_PASSWORD_LENGTH dans create_staff_request.rs). */
export const MIN_PASSWORD_LENGTH = 8

/**
 * Lettres et chiffres SANS les caractères qui se confondent à la lecture
 * (0 / O, 1 / l / I) : le mot de passe est recopié à la main par la personne.
 */
const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/**
 * Mot de passe aléatoire de `length` caractères.
 *
 * `crypto.getRandomValues` et pas `Math.random` : Math.random est prévisible, il ne doit
 * jamais servir pour un secret.
 */
export function generatePassword(length = 12): string {
  // Le plus grand multiple de la taille de l'alphabet qui tient dans un octet (0..255).
  // Un octet au-delà est rejeté : sinon les premiers caractères sortiraient un peu plus souvent
  // (256 n'est pas un multiple de 57, c'est le « biais du modulo »).
  const limit = 256 - (256 % ALPHABET.length)
  let password = ''
  while (password.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length))
    for (const byte of bytes) {
      if (byte < limit && password.length < length) password += ALPHABET[byte % ALPHABET.length]
    }
  }
  return password
}
