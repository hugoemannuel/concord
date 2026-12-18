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

  it('no dia de Natal, quem tem o último nível do badge de presentes vê o evento com o bônus somado', () => {
    const natal = { id: 0, kind: 'feriado' as const, percent: 300, holiday: 'Natal', starts_at: '2026-12-25T03:00:00Z', ends_at: '2026-12-26T03:00:00Z' }
    vi.setSystemTime(new Date('2026-12-25T15:00:00Z'))
    const boost = (earned: boolean): { boost: { percent: number; earned: boolean } } => ({ boost: { percent: 100, earned } })
    expect(renderToStaticMarkup(<BannerSwitch active={natal} next={null} gifts={boost(true)} />)).toContain('4x XP')
    expect(renderToStaticMarkup(<BannerSwitch active={natal} next={null} gifts={boost(false)} />)).toContain('3x XP')
    expect(renderToStaticMarkup(<BannerSwitch active={natal} next={null} />)).toContain('3x XP')
    // Na véspera o bônus ainda não vale, mesmo para quem já tem o último nível.
    vi.setSystemTime(new Date('2026-12-25T02:00:00Z'))
    const vespera = { ...natal, kind: 'surpresa' as const, percent: 200, starts_at: '2026-12-25T01:00:00Z' }
    expect(renderToStaticMarkup(<BannerSwitch active={vespera} next={null} gifts={boost(true)} />)).toContain('2x XP')
  })
})
