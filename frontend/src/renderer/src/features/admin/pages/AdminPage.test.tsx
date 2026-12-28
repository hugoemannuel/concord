import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { AccessState } from '../hooks/useAdminAccess'

let access: AccessState = 'ok'
vi.mock('../hooks/useAdminAccess', () => ({ useAdminAccess: () => ({ access, retry: () => {} }) }))

import { ADMIN_TABS } from '../lib/adminTabs'
import AdminPage from './AdminPage'

const render = (url: string, state: AccessState = 'ok'): string => {
  access = state
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/:aba?" element={<AdminPage />} />
      </Routes>
    </MemoryRouter>
  )
}

const selected = (html: string, id: string): boolean =>
  new RegExp(`id="admin-tab-${id}"[^>]*aria-selected="true"`).test(html)

describe('AdminPage', () => {
  it('quem não é do time vê só "Página não encontrada." (sem revelar o painel)', () => {
    const html = render('/admin/usuarios', 'not-found')
    expect(html).toContain('Página não encontrada.')
    expect(html).not.toContain('Painel do time')
    expect(html).not.toContain('role="tablist"')
  })

  it('carregando e erro de rede', () => {
    expect(render('/admin', 'loading')).toContain('Carregando…')
    const html = render('/admin', 'error')
    expect(html).toContain('Não foi possível carregar o painel.')
    expect(html).toContain('Tentar de novo')
  })

  it('a aba da URL fica selecionada e o painel é dela', () => {
    const html = render('/admin/auditoria')
    expect(html).toContain('Painel do time')
    expect(html).toContain('href="/observabilidade"')
    expect(selected(html, 'auditoria')).toBe(true)
    expect(html).toMatch(/role="tabpanel"[^>]*aria-labelledby="admin-tab-auditoria"/)
    expect(html).toContain('Pessoa do time')
  })

  it('mostra todas as abas do registro', () => {
    const html = render('/admin/visao-geral')
    for (const tab of ADMIN_TABS) expect(html).toContain(`>${tab.label}</button>`)
  })

  it('aba Eventos de XP fica logo após Desempenho e seleciona em /admin/eventos-xp', () => {
    const ids = ADMIN_TABS.map((t) => t.id)
    expect(ids.indexOf('eventos-xp')).toBe(ids.indexOf('desempenho') + 1)
    const html = render('/admin/eventos-xp')
    expect(selected(html, 'eventos-xp')).toBe(true)
    expect(html).toMatch(/role="tabpanel"[^>]*aria-labelledby="admin-tab-eventos-xp"/)
  })

  it('sem aba ou aba desconhecida não desenha o painel (vai para a primeira)', () => {
    expect(render('/admin/nao-existe')).not.toContain('role="tabpanel"')
  })
})
