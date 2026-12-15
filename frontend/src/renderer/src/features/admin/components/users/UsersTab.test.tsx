import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { UserRow } from '../../api/admin'
import { pageLoaded, startSearch } from '../../lib/paging'

const row: UserRow = {
  id: 'u1',
  username: 'bruno',
  display_name: 'Bruno',
  avatar_url: '',
  created_at: '2026-01-01T12:00:00Z',
  verified: false,
  suspended: true,
  is_bot: false,
  team: true
}
const list = pageLoaded(startSearch<UserRow>(''), '', 1, [row], true)
vi.mock('../../hooks/useUsers', () => ({
  useUserSearch: () => ({ list, loadMore: () => {}, reload: () => {} }),
  useUserDetail: () => ({ state: { status: 'loading' }, busy: true, reload: () => {} })
}))

import UsersTab from './UsersTab'

const render = (url: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <UsersTab />
    </MemoryRouter>
  )

describe('UsersTab', () => {
  it('a busca, as contas com os marcadores e o "Carregar mais"', () => {
    const html = render('/admin/usuarios')
    expect(html).toContain('placeholder="Nome, @usuário, e-mail ou id"')
    expect(html).toContain('Bruno')
    expect(html).toContain('@bruno')
    expect(html).toContain('>Time</li>')
    expect(html).toContain('>Suspensa</li>')
    expect(html).toContain('>E-mail por confirmar</li>')
    expect(html).toContain('Carregar mais')
    expect(html).toContain('Escolha uma conta para ver o detalhe.')
  })
  it('?conta= abre o detalhe, com o "Voltar" para o celular', () => {
    const html = render('/admin/usuarios?conta=u1')
    expect(html).toContain('Voltar')
    expect(html).toContain('aria-current="true"')
    expect(html).not.toContain('Escolha uma conta')
  })
})
