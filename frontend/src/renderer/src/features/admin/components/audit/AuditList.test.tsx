import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { AuditEntry } from '../../api/admin'
import { AuditList } from './AuditList'

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  actor: { id: 'a1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  action: 'usuario.suspender',
  target_type: 'usuario',
  target_id: 'u9',
  target_label: '@bruno',
  detail: { motivo: 'spam', alvo_do_time: true },
  created_at: '2026-12-14T13:05:00Z',
  ...over
})

const render = (entries: AuditEntry[]): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AuditList entries={entries} />
    </MemoryRouter>
  )

describe('AuditList', () => {
  it('cartões no celular e tabela em tela larga, com a ação em português', () => {
    const html = render([entry({})])
    expect(html).toContain('lg:hidden')
    expect(html).toContain('<table')
    expect(html).toContain('suspendeu')
    expect(html).toContain('Motivo: spam · alvo do time')
    expect(html).toContain('href="/admin/usuarios?conta=u9"')
  })
  it('conta apagada, servidor e tipo desconhecido', () => {
    const html = render([
      entry({
        id: 2,
        actor: null,
        target_type: 'servidor',
        target_id: 's1',
        target_label: 'Clube',
        detail: null
      }),
      entry({
        id: 3,
        action: 'recurso.desconhecido',
        target_type: 'recurso',
        target_id: 'r1',
        target_label: ''
      })
    ])
    expect(html).toContain('Conta apagada')
    expect(html).toContain('href="/admin/servidores?servidor=s1"')
    expect(html).toContain('recurso.desconhecido')
    expect(html).toContain('r1')
  })
})
