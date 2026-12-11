import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Table, type TableColumn } from './Table'

interface Patient {
  id: string
  name: string
  email: string
  sessions: number
}

const PATIENTS: Patient[] = [
  { id: '1', name: 'Jane Doe', email: 'jane@exemple.be', sessions: 3 },
  { id: '2', name: 'Marc Dupont', email: 'marc@exemple.be', sessions: 10 },
]

const COLUMNS: TableColumn<Patient>[] = [
  { key: 'name', header: 'Nom', render: (p) => p.name },
  { key: 'email', header: 'Email', secondary: true, render: (p) => p.email },
  { key: 'sessions', header: 'Séances', render: (p) => p.sessions, className: 'w-24' },
]

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')

describe('Table', () => {
  it('affiche les en-têtes et une ligne par élément, dans l’ordre', () => {
    render(<Table columns={COLUMNS} rows={PATIENTS} rowKey={(p) => p.id} />)

    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Nom', 'Email', 'Séances'])
    expect(bodyRows()).toHaveLength(2)

    const cells = within(bodyRows()[1]).getAllByRole('cell')
    expect(cells.map((td) => td.textContent)).toEqual(['Marc Dupontmarc@exemple.be', 'marc@exemple.be', '10'])
  })

  it('cache les colonnes secondaires sur mobile et les recopie sous la première', () => {
    render(<Table columns={COLUMNS} rows={PATIENTS} rowKey={(p) => p.id} />)

    const [first, email] = within(bodyRows()[0]).getAllByRole('cell')
    expect(email.className).toContain('hidden')
    expect(email.className).toContain('sm:table-cell')
    expect(screen.getByRole('columnheader', { name: 'Email' }).className).toContain('hidden')

    const copy = within(first).getByText('jane@exemple.be')
    expect(copy.className).toContain('sm:hidden')
  })

  it('applique la classe de colonne à l’en-tête et aux cellules', () => {
    render(<Table columns={COLUMNS} rows={PATIENTS} rowKey={(p) => p.id} />)

    expect(screen.getByRole('columnheader', { name: 'Séances' }).className).toContain('w-24')
    expect(within(bodyRows()[0]).getAllByRole('cell')[2].className).toContain('w-24')
  })

  it('affiche le message vide sur toute la largeur quand il n’y a aucune ligne', () => {
    render(<Table columns={COLUMNS} rows={[]} rowKey={(p) => p.id} emptyMessage="Aucun patient." />)

    const [row] = bodyRows()
    const cell = within(row).getByRole('cell')
    expect(cell.textContent).toBe('Aucun patient.')
    expect(cell.getAttribute('colspan')).toBe('3')
  })

  it('a un message vide par défaut', () => {
    render(<Table columns={COLUMNS} rows={[]} rowKey={(p) => p.id} />)

    expect(screen.getByText('Aucune donnée.')).toBeTruthy()
  })

  it('donne un titre accessible au tableau avec caption', () => {
    render(<Table columns={COLUMNS} rows={PATIENTS} rowKey={(p) => p.id} caption="Patients" />)

    expect(screen.getByRole('table', { name: 'Patients' })).toBeTruthy()
  })
})
