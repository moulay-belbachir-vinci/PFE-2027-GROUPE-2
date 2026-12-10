import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { StatCard } from './StatCard'

describe('StatCard', () => {
  it('affiche l’intitulé, le chiffre et l’indication', () => {
    render(<StatCard label="Clients" value={19} hint="Comptes clients" />)

    expect(screen.getByText('Clients')).toBeTruthy()
    expect(screen.getByText('19')).toBeTruthy()
    expect(screen.getByText('Comptes clients')).toBeTruthy()
  })

  it('affiche « … » tant que la valeur est en chargement', () => {
    render(<StatCard label="Clients" value={null} />)

    expect(screen.getByText('…')).toBeTruthy()
  })

  it('affiche 0 (et pas « … ») pour une valeur nulle chargée', () => {
    render(<StatCard label="Séances" value={0} />)

    expect(screen.getByText('0')).toBeTruthy()
  })
})
