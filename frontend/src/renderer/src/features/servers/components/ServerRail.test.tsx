import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

const team = vi.hoisted(() => ({ canManage: true }))

vi.mock('../store/serverStore', () => ({
  useServerStore: (sel: (s: unknown) => unknown) => sel({ clearCurrentServer: vi.fn() })
}))
vi.mock('../hooks/useServerRailSync', () => ({ useServerRailSync: vi.fn() }))
vi.mock('../hooks/useRailBadges', () => ({ useRailBadges: () => ({ dmUnread: 2, proposalsBadge: 7 }) }))
vi.mock('./ServerRailList', () => ({ default: () => <div>lista-de-servidores</div> }))
vi.mock('./RailCall', () => ({ default: () => <div>chamada</div> }))
vi.mock('./RailDms', () => ({ default: () => <div>dms</div> }))
vi.mock('./CreateServerModal', () => ({ default: () => null }))
vi.mock('../../guests/components/GuestVisitsRail', () => ({ default: () => <div>visitas</div> }))
vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel(team)
}))
vi.mock('../../apoio/store/apoioStore', () => ({
  useApoioStore: (sel: (s: unknown) => unknown) =>
    sel({ view: { open: true, ends_at: new Date(Date.now() + 3 * 86_400_000).toISOString() }, show: vi.fn() })
}))

const { default: ServerRail } = await import('./ServerRail')

function renderRail(path = '/friends'): { fixedTop: string; scroll: string; footer: string } {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <ServerRail />
    </MemoryRouter>
  )
  const scrollAt = html.indexOf('data-rail-scroll')
  const footerAt = html.indexOf('data-rail-footer')
  expect(scrollAt).toBeGreaterThan(0)
  expect(footerAt).toBeGreaterThan(scrollAt)
  return {
    fixedTop: html.slice(0, scrollAt),
    scroll: html.slice(scrollAt, footerAt),
    footer: html.slice(footerAt)
  }
}

describe('ServerRail', () => {
  it('início fixo no topo; chamada, DMs, servidores, visitas e "+" na área que rola, nesta ordem', () => {
    const { fixedTop, scroll } = renderRail()
    expect(fixedTop).toContain('aria-label="Início"')
    const order = ['chamada', 'dms', 'lista-de-servidores', 'visitas', 'aria-label="Adicionar servidor"']
    const at = order.map((piece) => scroll.indexOf(piece))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('Melhorias, Apoio e Área do time ficam no rodapé, fora da área que rola', () => {
    const { fixedTop, scroll, footer } = renderRail()
    const labels = ['aria-label="Melhorias"', 'aria-label="Apoie a Salinha', 'aria-label="Área do time"']
    const at = labels.map((label) => footer.indexOf(label))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    for (const label of labels) expect(fixedTop + scroll).not.toContain(label)
  })

  it('o rodapé mantém o selo de propostas e o indicador lateral de onde a pessoa está', () => {
    expect(renderRail().footer).toContain('>7<')
    expect(renderRail('/friends').footer).not.toContain('h-10')
    expect(renderRail('/melhorias').footer.match(/data-rail-indicator[^>]*h-10/g)).toHaveLength(1)
  })

  it('quem não é do time não vê a Área do time', () => {
    team.canManage = false
    const { footer } = renderRail()
    team.canManage = true
    expect(footer).not.toContain('Área do time')
    expect(footer).toContain('aria-label="Melhorias"')
  })
})
