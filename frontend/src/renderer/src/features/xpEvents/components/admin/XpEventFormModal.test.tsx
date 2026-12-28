import { beforeEach, describe, expect, it, vi } from 'vitest'

// Sem DOM: o portal vira o próprio conteúdo (mesmo padrão de Modal.test.tsx).
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))

import { renderToStaticMarkup } from 'react-dom/server'
import type { AdminXpEvent } from '../../lib/xpEventsAdmin'
import { XpEventFormModal } from './XpEventFormModal'

beforeEach(() => {
  vi.stubGlobal('document', { body: {} })
})

const weekendDrawn: AdminXpEvent = {
  id: 3,
  kind: 'weekend',
  percent: 200,
  starts_at: '2026-10-10T03:00:00Z',
  ends_at: '2026-10-12T03:00:00Z',
  manual: false,
  status: 'scheduled'
}

describe('XpEventFormModal', () => {
  it('modo criação mostra alternador agora/agendar e botão Disparar agora', () => {
    const html = renderToStaticMarkup(
      <XpEventFormModal
        open
        editing={null}
        saving={false}
        serverError={null}
        onSubmit={() => {}}
        onClose={() => {}}
      />
    )
    expect(html).toContain('Novo evento de XP')
    expect(html).toContain('Começar agora')
    expect(html).toContain('Agendar data')
    expect(html).toContain('Disparar agora')
    expect(html).toContain(
      'Feriados e sobreposições com outros eventos são bloqueados automaticamente. Multiplicador fixo em 2x.'
    )
  })

  it('modo edição de weekend sorteado mostra Salvar alteração, campo de início e preset de 2 d', () => {
    const html = renderToStaticMarkup(
      <XpEventFormModal
        open
        editing={weekendDrawn}
        saving={false}
        serverError="A data escolhida coincide com um feriado ou outro evento."
        onSubmit={() => {}}
        onClose={() => {}}
      />
    )
    expect(html).toContain('Alterar evento de XP')
    expect(html).toContain('Início (horário local)')
    expect(html).toContain('Salvar alteração')
    expect(html).toContain('2 d')
    expect(html).toContain('A data escolhida coincide com um feriado ou outro evento.')
  })
})
