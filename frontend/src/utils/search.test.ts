import { describe, expect, it } from 'vitest'

import { matchesSearch, normalize } from './search'

describe('normalize', () => {
  it('met en minuscules et retire les accents', () => {
    expect(normalize('Élodie Gaëlle ÇA')).toBe('elodie gaelle ca')
  })
})

describe('matchesSearch', () => {
  const elodie = ['Élodie', 'Martin', 'elodie.martin@kineline.be']

  it.each([
    ['', true],
    ['   ', true],
    ['elodie', true],
    ['ÉLO', true],
    ['martin elo', true], // ordre des mots libre
    ['kineline.be', true],
    ['  martin   elodie ', true],
    ['marc', false],
    ['elodie dupont', false], // chaque mot doit correspondre
  ])('« %s » -> %s', (search, expected) => {
    expect(matchesSearch(elodie, search)).toBe(expected)
  })
})
