import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import XpEventBanner, { LiveBanner } from './XpEventBanner'

const event = {
  id: 1,
  kind: 'surpresa' as const,
  percent: 200,
  starts_at: '2026-10-08T22:00:00Z',
  ends_at: '2026-10-08T22:30:00Z'
}

describe('XpEventBanner', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  // O SSR lê o estado inicial do store (sem evento).
  it('sem evento, nada', () => {
    expect(renderToStaticMarkup(<XpEventBanner />)).toBe('')
  })

  it('evento valendo: a faixa com o tempo que falta', () => {
    vi.setSystemTime(Date.parse('2026-10-08T22:29:58Z'))
    const html = renderToStaticMarkup(<LiveBanner event={event} />)
    expect(html).toContain('Evento Surpresa')
    expect(html).toContain('termina em 00:02')
  })

  it('evento que já acabou (sem o aviso de fim ainda), nada', () => {
    vi.setSystemTime(Date.parse('2026-10-08T22:30:00Z'))
    expect(renderToStaticMarkup(<LiveBanner event={event} />)).toBe('')
  })
})
