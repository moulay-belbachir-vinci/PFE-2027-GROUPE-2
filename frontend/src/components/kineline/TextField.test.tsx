import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { TextField } from './TextField'

describe('TextField', () => {
  it("relie l'intitulé au champ", () => {
    render(<TextField label="Email" />)

    // getByLabelText trouve l'input via son <label> : ça échoue si le lien htmlFor/id manque
    expect(screen.getByLabelText('Email').tagName).toBe('INPUT')
  })

  it("transmet les props de l'input", () => {
    const onChange = vi.fn()
    render(<TextField label="Email" type="email" placeholder="vous@exemple.be" required onChange={onChange} />)
    const input = screen.getByLabelText('Email') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'jane@kineline.be' } })

    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('vous@exemple.be')
    expect(input.required).toBe(true)
    expect(onChange).toHaveBeenCalledOnce()
  })

  it("n'affiche pas d'erreur par défaut", () => {
    render(<TextField label="Email" />)

    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBeNull()
  })

  it("affiche l'erreur et la relie au champ", () => {
    render(<TextField label="Email" error="Adresse email invalide." />)
    const input = screen.getByLabelText('Email')
    const error = screen.getByText('Adresse email invalide.')

    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(error.id)
  })

  it("garde l'id donné", () => {
    render(<TextField label="Email" id="login-email" />)

    expect(screen.getByLabelText('Email').id).toBe('login-email')
  })
})
