import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../api/avisos', () => ({ sendAviso: vi.fn() }))

import { NotifyUserModalBody } from './NotifyUserModal'

describe('NotifyUserModalBody', () => {
  it('renderiza destinatário, campos Assunto e Corpo e opções completas de aviso', () => {
    const html = renderToStaticMarkup(
      <NotifyUserModalBody
        target={{ userId: 'u2', name: 'Bruno', username: 'bruno', avatarUrl: null }}
        onClose={() => {}}
      />
    )
    expect(html).toContain('Bruno')
    expect(html).toContain('@bruno')
    expect(html).toContain('Assunto')
    expect(html).toContain('Corpo')
    expect(html).toContain('O botão leva para')
    expect(html).toContain('Adicionar imagem (opcional)')
    expect(html).toContain('Fica no ar por')
    expect(html).toContain('Enviar aviso')
    expect(html).toContain('Cancelar')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })
})
