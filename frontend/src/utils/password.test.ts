import { describe, expect, it } from 'vitest'

import { MIN_PASSWORD_LENGTH, generatePassword } from './password'

describe('generatePassword', () => {
  it('fait 12 caractères par défaut, assez pour le backend', () => {
    expect(generatePassword()).toHaveLength(12)
    expect(generatePassword().length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH)
  })

  it('respecte la longueur demandée', () => {
    expect(generatePassword(20)).toHaveLength(20)
  })

  it('ne contient que des lettres et chiffres faciles à recopier', () => {
    const many = Array.from({ length: 50 }, () => generatePassword()).join('')

    expect(many).toMatch(/^[a-zA-Z2-9]+$/)
    expect(many).not.toMatch(/[0O1lI]/)
  })

  it('donne un mot de passe différent à chaque appel', () => {
    const passwords = new Set(Array.from({ length: 20 }, () => generatePassword()))

    expect(passwords.size).toBe(20)
  })
})
