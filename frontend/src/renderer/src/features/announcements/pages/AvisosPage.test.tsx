import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../api/avisos', () => ({ fetchAvisoHistory: vi.fn(), sendAviso: vi.fn(), endAviso: vi.fn() }))

import { AvisosAdminView } from './AvisosPage'

describe('AvisosAdminView', () => {
  const html = renderToStaticMarkup(<AvisosAdminView />)

  it('começa vazia: diz o que falta e não deixa enviar', () => {
    expect(html).toContain('Escreva o título.')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
    expect(html).not.toContain('Enviar para todo mundo?')
  })

  it('a prévia não recebe clique nem foco', () => {
    expect(html).toMatch(/<div inert=""[^>]*>/)
    expect(html).toContain('Entendi')
  })
})
