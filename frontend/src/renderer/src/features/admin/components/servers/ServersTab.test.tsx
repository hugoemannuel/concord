import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { ServerRow } from '../../api/admin'
import { pageLoaded, startSearch } from '../../lib/paging'

const row: ServerRow = {
  id: 's1',
  name: 'Clube',
  icon_url: '',
  owner: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  members: 12,
  level: 3,
  created_at: '2026-01-01T12:00:00Z',
  suspended_at: '2026-12-28T15:00:00Z'
}
const list = pageLoaded(startSearch<ServerRow>(''), '', 1, [row], false)
vi.mock('../../hooks/useServers', () => ({
  useServerSearch: () => ({ list, loadMore: () => {}, reload: () => {}, patch: () => {}, remove: () => {} }),
  useServerDetail: () => ({ state: { status: 'error', error: new Error('x') }, busy: false, reload: () => {} })
}))

import ServersTab from './ServersTab'

const render = (url: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <ServersTab />
    </MemoryRouter>
  )

describe('ServersTab', () => {
  it('a busca e os servidores com dono, membros e nível', () => {
    const html = render('/admin/servidores')
    expect(html).toContain('placeholder="Nome do servidor, dono ou id"')
    expect(html).toContain('Clube')
    expect(html).toContain('Suspenso')
    expect(html).toMatch(/@ana · 12 membros · Nível 3 · criado em \d\d\/\d\d\/2026/)
    expect(html).not.toContain('Carregar mais')
  })
  it('?servidor= abre o detalhe; falhou, deixa tentar de novo', () => {
    const html = render('/admin/servidores?servidor=s1')
    expect(html).toContain('Voltar')
    expect(html).toContain('Tentar de novo')
  })
})
