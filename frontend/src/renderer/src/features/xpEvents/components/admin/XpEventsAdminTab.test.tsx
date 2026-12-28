import { beforeEach, describe, expect, it, vi } from 'vitest'

// Sem DOM: o portal vira o próprio conteúdo (mesmo padrão de Modal.test.tsx).
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))

import { renderToStaticMarkup } from 'react-dom/server'
import type { AdminXpEvent, AdminXpOverview } from '../../lib/xpEventsAdmin'
import type { LoadStatus } from '../../hooks/useXpEventsAdmin'

beforeEach(() => {
  vi.stubGlobal('document', { body: {} })
})

let mockState: {
  status: LoadStatus
  data: AdminXpOverview | null
} = { status: 'ok', data: null }

vi.mock('../../hooks/useXpEventsAdmin', () => ({
  useXpEventsAdmin: () => ({
    ...mockState,
    saving: false,
    formError: null,
    clearFormError: () => {},
    reload: () => {},
    create: async () => true,
    update: async () => true,
    cancel: async () => true
  })
}))

import XpEventsAdminTab from './XpEventsAdminTab'
import { XpEventCancelModal } from './XpEventCancelModal'

const sampleEvent = (over: Partial<AdminXpEvent> = {}): AdminXpEvent => ({
  id: 1,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2026-10-10T22:00:00Z',
  ends_at: '2026-10-11T01:00:00Z',
  manual: false,
  status: 'scheduled',
  ...over
})

describe('XpEventsAdminTab', () => {
  it('exibe carregamento e erro com retry', () => {
    mockState = { status: 'loading', data: null }
    expect(renderToStaticMarkup(<XpEventsAdminTab />)).toContain('Carregando…')

    mockState = { status: 'error', data: null }
    const html = renderToStaticMarkup(<XpEventsAdminTab />)
    expect(html).toContain('Não foi possível carregar os eventos de XP.')
    expect(html).toContain('Tentar de novo')
  })

  it('exibe estados vazios quando não há ativo, futuros nem histórico', () => {
    mockState = {
      status: 'ok',
      data: { active: null, upcoming: [], next_holiday: null, history: [] }
    }
    const html = renderToStaticMarkup(<XpEventsAdminTab />)
    expect(html).toContain('Nenhum evento de XP ativo agora.')
    expect(html).toContain('Nenhum evento futuro agendado.')
    expect(html).toContain('Nenhum evento no histórico.')
    expect(html).toContain('Novo evento')
    expect(html).toContain('Atualizar')
  })

  it('exibe ativo com Encerrar agora, próximos com ações e próximo feriado', () => {
    mockState = {
      status: 'ok',
      data: {
        active: sampleEvent({ id: 5, kind: 'surpresa', manual: true, status: 'active' }),
        upcoming: [
          sampleEvent({ id: 6, kind: 'happy_hour', manual: false, status: 'scheduled' }),
          sampleEvent({ id: 7, kind: 'maratona', manual: true, status: 'scheduled' })
        ],
        next_holiday: sampleEvent({
          id: 0,
          kind: 'feriado',
          percent: 300,
          holiday: 'Natal',
          status: 'scheduled'
        }),
        history: []
      }
    }
    const html = renderToStaticMarkup(<XpEventsAdminTab />)
    expect(html).toContain('Encerrar agora')
    expect(html).toContain('Alterar data')
    expect(html).toContain('Sorteado')
    expect(html).toContain('Manual')
    expect(html).toContain('Feriado (3x)')
    expect(html).toContain('Natal')
  })
})

describe('XpEventCancelModal', () => {
  it('mostra o texto correto para ativo, manual futuro e sorteado futuro', () => {
    const activeHtml = renderToStaticMarkup(
      <XpEventCancelModal
        event={sampleEvent({ status: 'active', manual: true })}
        saving={false}
        onConfirm={() => {}}
        onClose={() => {}}
      />
    )
    expect(activeHtml).toContain('Encerrar evento agora?')
    expect(activeHtml).toContain('O multiplicador volta ao normal na hora para quem está em chamada.')

    const manualHtml = renderToStaticMarkup(
      <XpEventCancelModal
        event={sampleEvent({ status: 'scheduled', manual: true })}
        saving={false}
        onConfirm={() => {}}
        onClose={() => {}}
      />
    )
    expect(manualHtml).toContain('Cancelar evento agendado?')
    expect(manualHtml).toContain('O evento sai da agenda e do banner de próximo evento.')

    const drawnHtml = renderToStaticMarkup(
      <XpEventCancelModal
        event={sampleEvent({ status: 'scheduled', manual: false })}
        saving={false}
        onConfirm={() => {}}
        onClose={() => {}}
      />
    )
    expect(drawnHtml).toContain('Cancelar evento agendado?')
    expect(drawnHtml).toContain(
      'Este evento será cancelado e o sistema sorteará automaticamente outro no lugar.'
    )
  })
})
