import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Exécuté avant chaque fichier de test (voir `test.setupFiles` dans vite.config.ts).
// Sans `globals: true`, Testing Library ne nettoie pas le DOM tout seul : on le fait ici
// pour que chaque test parte d'une page vide, d'un localStorage vide et sans mocks restants.
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
