import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import XpEventBanner, { BannerSwitch } from './XpEventBanner'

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
    const html = renderToStaticMarkup(<BannerSwitch active={event} next={null} />)
    expect(html).toContain('Evento Surpresa')
    expect(html).toContain('00:02')
  })

  it('sem evento valendo, o próximo', () => {
    vi.setSystemTime(Date.parse('2026-10-08T12:00:00Z'))
    const html = renderToStaticMarkup(<BannerSwitch active={null} next={event} />)
    expect(html).toContain('Próximo')
    expect(html).toContain('Evento Surpresa')
  })

  it('o próximo começou (antes do WS): vira a faixa do ativo', () => {
    vi.setSystemTime(Date.parse('2026-10-08T22:10:00Z'))
    const html = renderToStaticMarkup(<BannerSwitch active={null} next={event} />)
    expect(html).toContain('Evento de XP ativo')
    expect(html).toContain('20:00')
  })

  it('evento que já acabou (sem o aviso de fim ainda), nada', () => {
    vi.setSystemTime(Date.parse('2026-10-08T22:30:00Z'))
    expect(renderToStaticMarkup(<BannerSwitch active={event} next={null} />)).toBe('')
  })
})
