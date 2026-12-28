import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PANEL_TABS } from '../lib/panelTabs'

// Do time tech (o mesmo canManage dos Avisos): ganha o link para o painel do time.
let isTeam = false
vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (pick: (s: { canManage: boolean }) => unknown) => pick({ canManage: isTeam })
}))
import LiveObservability from './LiveObservability'

const render = (url: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/observabilidade/:aba?" element={<LiveObservability />} />
      </Routes>
    </MemoryRouter>
  )

const selected = (html: string, id: string): boolean =>
  new RegExp(`id="obs-tab-${id}"[^>]*aria-selected="true"`).test(html)

describe('LiveObservability', () => {
  it('a aba da URL fica selecionada e o painel é dela', () => {
    const html = render('/observabilidade/chamadas?dias=3')
    expect(html).toContain('role="tablist"')
    expect(selected(html, 'chamadas')).toBe(true)
    expect(html).toMatch(/id="obs-tab-lives"[^>]*aria-selected="false"[^>]*tabindex="-1"/)
    expect(html).toMatch(/role="tabpanel"[^>]*aria-labelledby="obs-tab-chamadas"/)
    expect(html).toMatch(/aria-pressed="true"[^>]*>3 dias</)
  })
  it('sem aba (ou aba desconhecida) mostra a primeira; período padrão 7 dias', () => {
    for (const url of ['/observabilidade', '/observabilidade/nao-existe']) {
      const html = render(url)
      expect(selected(html, PANEL_TABS[0].id)).toBe(true)
      expect(html).toMatch(/aria-pressed="true"[^>]*>7 dias</)
    }
  })
  it('mostra todas as abas do registro', () => {
    const html = render('/observabilidade/lives')
    for (const tab of PANEL_TABS) expect(html).toContain(`>${tab.label}</button>`)
  })
  it('o link para o painel do time aparece só para o time', () => {
    isTeam = false
    expect(render('/observabilidade/lives')).not.toContain('href="/admin"')
    isTeam = true
    expect(render('/observabilidade/lives')).toContain('href="/admin"')
    isTeam = false
  })
  it('o cabeçalho e a área principal não cortam controles nem usam tokens legados', () => {
    isTeam = true
    const html = render('/observabilidade/lives')
    isTeam = false
    expect(html).toContain('max-w-7xl')
    expect(html).toContain('max-w-full')
    expect(html).toMatch(/role="group"[^>]*aria-label="Período"[^>]*flex-wrap/)
    expect(html).toMatch(/<button[^>]*whitespace-nowrap[^>]*>3 dias</)
    expect(html).not.toContain('text-gray-100')
    expect(html).not.toContain('text-base')
  })
})
