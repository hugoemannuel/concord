import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  serverId: 's1' as string | undefined,
  byServer: {} as Record<string, unknown[]>
}))

vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (sel: (s: unknown) => unknown) =>
    selectServer(sel)
}))

function selectServer(sel: (s: unknown) => unknown): unknown {
  return sel({ currentServer: h.serverId ? { id: h.serverId } : null })
}

vi.mock('../../servers/store/serverSettingsStore', () => ({
  useServerSettingsStore: { getState: () => ({ close: vi.fn() }) }
}))

vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn() }
}))

vi.mock('../../chat/api/messages', () => ({
  deleteChannelMessage: vi.fn()
}))

vi.mock('../store/serverReportsStore', () => ({
  useServerReportsStore: Object.assign(
    (sel: (s: unknown) => unknown) => sel({ byServer: h.byServer }),
    { getState: () => ({ load: vi.fn().mockResolvedValue(undefined), resolve: vi.fn() }) }
  )
}))

import ServerReportsSection from './ServerReportsSection'

describe('ServerReportsSection', () => {
  beforeEach(() => {
    h.serverId = 's1'
    h.byServer = {}
  })

  it('carregando exibe skeleton', () => {
    expect(renderToStaticMarkup(<ServerReportsSection />)).toContain('Carregando')
  })

  it('lista vazia em aberto exibe mensagem padrão e filtros', () => {
    h.byServer = { s1: [] }
    const html = renderToStaticMarkup(<ServerReportsSection />)
    expect(html).toContain('Em aberto')
    expect(html).toContain('Resolvidas')
    expect(html).toContain('Arquivadas')
    expect(html).toContain('Nenhuma denúncia em aberto.')
  })

  it('sem servidor aberto retorna vazio', () => {
    h.serverId = undefined
    expect(renderToStaticMarkup(<ServerReportsSection />)).toBe('')
  })

  it('renderiza denúncias carregadas na fila', () => {
    h.byServer = {
      s1: [
        {
          id: 'r1',
          target_type: 'message',
          destination: 'server',
          status: 'open',
          category: 'harassment',
          details: 'ofensa',
          reporter_id: 'u1',
          channel_id: 'c1',
          message_id: 'm1',
          evidence_snapshot: {
            message: {
              content: 'texto denunciado',
              author_id: 'u2',
              author_name: 'Bad',
              author_username: 'bad',
              channel_id: 'c1',
              channel_name: 'geral',
              created_at: '2026-12-14T20:00:00Z'
            }
          },
          resolution_note: '',
          created_at: '2026-12-14T20:00:00Z'
        }
      ]
    }
    const html = renderToStaticMarkup(<ServerReportsSection />)
    expect(html).toContain('texto denunciado')
    expect(html).toContain('Ir para mensagem')
    expect(html).toContain('Excluir mensagem')
  })
})
