import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ApoioReport } from '../../api/envios/apoio'
import type { LoadState } from '../../hooks/useLoad'

const loads = vi.hoisted(() => ({ state: { status: 'loading' } as LoadState<unknown> }))
vi.mock('../../hooks/useLoad', () => ({ useLoad: () => ({ state: loads.state, busy: false, reload: () => {} }) }))
vi.mock('../../hooks/envios/useComunicadoOverview', () => ({
  useComunicadoOverview: () => ({
    overview: { accounts: 142, sending: null, history: [] },
    progress: null,
    reload: async () => {},
    watch: () => {}
  })
}))
vi.mock('../../hooks/envios/useComunicadoSend', () => ({
  useComunicadoSend: () => ({ busy: null, last: null, repeat: null, dismissRepeat: () => {}, test: async () => {}, send: async () => {} })
}))
vi.mock('../../hooks/envios/useAccountSearch', () => ({
  useAccountSearch: () => ({ query: '', setQuery: () => {}, results: [], loading: false })
}))

import ApoioTab from './ApoioTab'
import ComunicadosTab from './ComunicadosTab'

describe('ComunicadosTab', () => {
  it('monta o fluxo com o número de contas e o histórico vazio', () => {
    const html = renderToStaticMarkup(<ComunicadosTab />)
    expect(html).toContain('1. Escreva o texto')
    expect(html).toContain('Mandar para todas as contas (142)')
    expect(html).toContain('Nenhum comunicado enviado ainda.')
  })
})

describe('ApoioTab', () => {
  beforeEach(() => {
    loads.state = { status: 'loading' }
  })

  it('carregando e erro com tentar de novo', () => {
    expect(renderToStaticMarkup(<ApoioTab />)).toContain('Carregando…')
    loads.state = { status: 'error', error: new Error('x') }
    const html = renderToStaticMarkup(<ApoioTab />)
    expect(html).toContain('Não foi possível carregar os apoiadores.')
    expect(html).toContain('Tentar de novo')
  })

  it('carregado: os números da campanha', () => {
    const report: ApoioReport = { campaign: 'c', ends_at: null, closed: true, closed_at: '2026-12-31T12:00:00Z', total_cents: 0, supporters: [] }
    loads.state = { status: 'ready', data: report }
    const html = renderToStaticMarkup(<ApoioTab />)
    expect(html).toContain('Encerrada em 31/12/2026')
    expect(html).toContain('Ninguém encontrado.')
  })
})
