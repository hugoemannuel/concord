import { describe, expect, it } from 'vitest'
import { bigTime, count, dayLabel, listenedAs, longTime, period, plural } from './format'

describe('textos dos números', () => {
  it('milhar com ponto', () => expect(count(1284)).toBe('1.284'))

  it('singular e plural', () => {
    expect(plural(1, 'dia', 'dias')).toBe('1\u00a0dia')
    expect(plural(1200, 'dia', 'dias')).toBe('1.200\u00a0dias')
  })

  it('dia por extenso, com o primeiro ordinal', () => {
    expect(dayLabel('2026-11-22')).toBe('22\u00a0de\u00a0novembro')
    expect(dayLabel('2026-12-01')).toBe('1º\u00a0de\u00a0dezembro')
  })

  it('tempo grande: horas cheias ou minutos', () => {
    expect(bigTime(212 * 3600 + 1800)).toEqual({ value: 212, unit: 'horas' })
    expect(bigTime(3700)).toEqual({ value: 1, unit: 'hora' })
    expect(bigTime(47 * 60)).toEqual({ value: 47, unit: 'minutos' })
  })

  it('tempo por extenso', () => {
    expect(longTime(7 * 3600 + 42 * 60)).toBe('7h 42min')
    expect(longTime(7200)).toBe('2h')
    expect(longTime(31 * 60)).toBe('31min')
  })

  it('comparação só quando rende', () => {
    expect(listenedAs(212 * 3600)).toBe('Dá quase 9 dias inteiros de fone na orelha.')
    expect(listenedAs(9 * 3600)).toBe('Dá para ver 4 filmes seguidos, com pipoca.')
    expect(listenedAs(3600)).toBeNull()
  })

  it('período do dia', () => {
    expect([2, 8, 14, 22].map(period)).toEqual(['madrugada', 'manha', 'tarde', 'noite'])
  })
})
