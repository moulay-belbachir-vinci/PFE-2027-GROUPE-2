import { describe, expect, it } from 'vitest'

import { TOKEN_KEY, clearToken, getToken, setToken } from './tokenStorage'

// Le localStorage est celui de jsdom ; src/test/setup.ts le vide après chaque test.
describe('tokenStorage', () => {
  it("renvoie null quand aucun token n'est enregistré", () => {
    expect(getToken()).toBeNull()
  })

  it('enregistre le token dans le localStorage', () => {
    setToken('abc.def.ghi')

    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc.def.ghi')
    expect(getToken()).toBe('abc.def.ghi')
  })

  it('remplace un token existant', () => {
    setToken('ancien')
    setToken('nouveau')

    expect(getToken()).toBe('nouveau')
  })

  it('supprime le token', () => {
    setToken('abc.def.ghi')

    clearToken()

    expect(getToken()).toBeNull()
  })

  it('ne touche pas aux autres clés du localStorage', () => {
    localStorage.setItem('autre', 'valeur')
    setToken('abc.def.ghi')

    clearToken()

    expect(localStorage.getItem('autre')).toBe('valeur')
  })
})
