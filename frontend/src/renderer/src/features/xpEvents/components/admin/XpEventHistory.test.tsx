import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AdminXpEvent } from '../../lib/xpEventsAdmin'
import { XpEventHistory } from './XpEventHistory'

const historyItems: AdminXpEvent[] = [
  {
    id: 1,
    kind: 'happy_hour',
    percent: 200,
    starts_at: '2026-10-01T22:00:00Z',
    ends_at: '2026-10-02T01:00:00Z',
    manual: false,
    status: 'ended'
  },
  {
    id: 2,
    kind: 'surpresa',
    percent: 200,
    starts_at: '2026-10-02T15:00:00Z',
    ends_at: '2026-10-02T16:00:00Z',
    manual: true,
    cancelled_at: '2026-10-02T14:00:00Z',
    status: 'cancelled'
  }
]

describe('XpEventHistory', () => {
  it('renderiza estado vazio', () => {
    expect(renderToStaticMarkup(<XpEventHistory events={[]} />)).toContain(
      'Nenhum evento no histórico.'
    )
  })

  it('renderiza cartões para celular e tabela para desktop com Encerrado e Cancelado', () => {
    const html = renderToStaticMarkup(<XpEventHistory events={historyItems} />)
    expect(html).toContain('lg:hidden')
    expect(html).toContain('<table')
    expect(html).toContain('Encerrado')
    expect(html).toContain('Cancelado')
    expect(html).toContain('Sorteado')
    expect(html).toContain('Manual')
  })
})
