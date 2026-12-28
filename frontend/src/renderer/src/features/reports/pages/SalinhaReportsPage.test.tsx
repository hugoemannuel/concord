import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  summaryLoaded: true,
  canManage: false,
  reports: null as unknown[] | null,
  loadSummary: vi.fn().mockResolvedValue(undefined),
  load: vi.fn().mockResolvedValue(undefined),
  resolve: vi.fn()
}))

vi.mock('react-router-dom', () => ({
  Navigate: ({ to }: { to: string }) => <div>REDIRECT:{to}</div>
}))

vi.mock('../store/salinhaReportsStore', () => ({
  useSalinhaReportsStore: Object.assign(
    (sel: (s: unknown) => unknown) =>
      sel({
        summaryLoaded: h.summaryLoaded,
        canManage: h.canManage,
        reports: h.reports
      }),
    {
      getState: () => ({
        loadSummary: h.loadSummary,
        load: h.load,
        resolve: h.resolve
      })
    }
  )
}))

import SalinhaReportsPage from './SalinhaReportsPage'

const renderPage = (): string => renderToStaticMarkup(<SalinhaReportsPage />)

describe('SalinhaReportsPage', () => {
  beforeEach(() => {
    h.summaryLoaded = true
    h.canManage = false
    h.reports = null
  })

  it('redireciona quem não é do time para Melhorias', () => {
    expect(renderPage()).toContain('REDIRECT:/melhorias')
  })

  it('time tech vê filtros por status e tipo e mensagem de lista vazia', () => {
    h.canManage = true
    h.reports = []
    const html = renderPage()
    expect(html).toContain('Denúncias')
    expect(html).toContain('Em aberto')
    expect(html).toContain('Resolvidas')
    expect(html).toContain('Arquivadas')
    expect(html).toContain('Todas')
    expect(html).toContain('Mensagens')
    expect(html).toContain('Perfis')
    expect(html).toContain('Servidores')
    expect(html).toContain('Nenhuma denúncia em aberto.')
  })
})
