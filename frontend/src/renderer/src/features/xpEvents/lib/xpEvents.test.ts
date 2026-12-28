import { describe, expect, it } from 'vitest'
import {
  formatRemaining,
  isLive,
  liveXpEvent,
  multiplierLabel,
  parseXpEventView,
  startToastText,
  xpEventKey,
  xpEventName,
  type XpEvent
} from './xpEvents'

const ev = (over: Partial<XpEvent> = {}): XpEvent => ({
  id: 1,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2026-10-08T22:00:00Z',
  ends_at: '2026-10-09T01:00:00Z',
  ...over
})

describe('xpEvents', () => {
  it('nome de cada tipo; título customizado prevalece e feriado leva o nome do dia', () => {
    expect(xpEventName(ev())).toBe('Happy Hour')
    expect(xpEventName(ev({ title: '  Lançamento do Salinha Oficial  ' }))).toBe(
      'Lançamento do Salinha Oficial'
    )
    expect(xpEventName(ev({ title: '   ' }))).toBe('Happy Hour')
    expect(xpEventName(ev({ kind: 'weekend' }))).toBe('Weekend XP')
    expect(xpEventName(ev({ kind: 'madrugada' }))).toBe('Madrugada Premiada')
    expect(xpEventName(ev({ kind: 'surpresa' }))).toBe('Evento Surpresa')
    expect(xpEventName(ev({ kind: 'maratona' }))).toBe('Maratona Salinha')
    expect(xpEventName(ev({ kind: 'feriado', holiday: 'Natal' }))).toBe('Feriado Especial: Natal')
    expect(xpEventName(ev({ kind: 'feriado' }))).toBe('Feriado Especial')
  })

  it('multiplicador em "Nx"', () => {
    expect(multiplierLabel(200)).toBe('2x')
    expect(multiplierLabel(300)).toBe('3x')
    expect(multiplierLabel(250)).toBe('2,5x')
  })

  it('ativo só dentro da janela', () => {
    const e = ev()
    expect(isLive(e, Date.parse('2026-10-08T21:59:59Z'))).toBe(false)
    expect(isLive(e, Date.parse('2026-10-08T22:00:00Z'))).toBe(true)
    expect(isLive(e, Date.parse('2026-10-09T01:00:00Z'))).toBe(false)
    expect(isLive(null, 0)).toBe(false)
  })

  it('o que vale agora: o ativo ou o próximo que já começou', () => {
    const active = ev()
    const next = ev({ id: 2, starts_at: '2026-10-09T01:00:00Z', ends_at: '2026-10-09T03:00:00Z' })
    expect(liveXpEvent(active, next, Date.parse('2026-10-08T23:00:00Z'))).toBe(active)
    expect(liveXpEvent(active, next, Date.parse('2026-10-09T01:00:00Z'))).toBe(next)
    expect(liveXpEvent(null, next, Date.parse('2026-10-08T23:00:00Z'))).toBeNull()
    expect(liveXpEvent(null, null, 0)).toBeNull()
  })

  it('tempo restante: mm:ss, horas e dias', () => {
    expect(formatRemaining(65_000)).toBe('01:05')
    expect(formatRemaining(0)).toBe('00:00')
    expect(formatRemaining(-5)).toBe('00:00')
    expect(formatRemaining((2 * 60 + 5) * 60_000)).toBe('2 h 05 min')
    expect(formatRemaining((47 * 60 + 30) * 60_000)).toBe('1 d 23 h')
  })

  it('chave muda por tipo e início', () => {
    expect(xpEventKey(ev())).toBe(xpEventKey(ev({ id: 9 })))
    expect(xpEventKey(ev())).not.toBe(xpEventKey(ev({ kind: 'weekend' })))
    expect(xpEventKey(null)).toBe('')
  })

  it('texto do aviso de início', () => {
    expect(startToastText(ev())).toBe('Happy Hour começou: 2x XP nas salas de voz')
    expect(startToastText(ev({ title: 'Lançamento do Salinha Oficial', percent: 300 }))).toBe(
      'Lançamento do Salinha Oficial começou: 3x XP nas salas de voz'
    )
  })

  it('lê o corpo do servidor e descarta o inválido', () => {
    const none = { active: null, next: null }
    const custom = ev({ title: 'Lançamento', percent: 300 })
    expect(parseXpEventView({ active: custom, next: null })).toEqual({ active: custom, next: null })
    expect(parseXpEventView({ active: null, next: ev() })).toEqual({ active: null, next: ev() })
    expect(parseXpEventView({ active: null })).toEqual(none)
    expect(parseXpEventView({ active: { kind: 'x' } })).toEqual(none)
    expect(parseXpEventView({ active: { ...ev(), kind: 'desconhecido' } })).toEqual(none)
    expect(parseXpEventView({ active: { ...ev(), title: 123 as unknown as string } })).toEqual(none)
    expect(parseXpEventView({ next: { ...ev(), kind: 'toString' } })).toEqual(none)
    expect(parseXpEventView(null)).toEqual(none)
  })
})
