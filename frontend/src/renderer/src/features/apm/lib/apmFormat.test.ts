import { describe, expect, it } from 'vitest'
import {
  formatDuration,
  formatPct,
  formatRate,
  formatSegmentRange,
  formatWhen,
  periodLabel,
  pointLabelFor,
  formatSince,
  shownLabel
} from './apmFormat'

describe('apmFormat', () => {
  it('conta o que aparece na lista, com e sem filtro', () => {
    expect(shownLabel(1, 1, 'rota', 'rotas')).toBe('1 rota')
    expect(shownLabel(12, 12, 'rota', 'rotas')).toBe('12 rotas')
    expect(shownLabel(3, 12, 'rota', 'rotas')).toBe('3 de 12 rotas')
  })

  it('escolhe a unidade que se lê melhor, em português', () => {
    expect(formatDuration(0)).toBe('0 ms')
    expect(formatDuration(null)).toBe('0 ms')
    expect(formatDuration(12.34)).toBe('12,3 ms')
    expect(formatDuration(456.2)).toBe('456 ms')
    expect(formatDuration(1420)).toBe('1,4 s')
    expect(formatDuration(12500)).toBe('13 s')
    expect(formatDuration(150_000)).toBe('2,5 min')
    expect(formatDuration(5_400_000)).toBe('1,5 h')
  })

  it('formata taxas, porcentagens e faixas', () => {
    expect(formatRate(0)).toBe('0 por min')
    expect(formatRate(1618.4)).toBe('1.618 por min')
    expect(formatRate(12.34)).toBe('12,3 por min')
    expect(formatPct(0)).toBe('0%')
    expect(formatPct(0.02)).toBe('0,02%')
    expect(formatPct(0.001)).toBe('menos de 0,01%')
    expect(formatPct(3.46)).toBe('3,5%')
    expect(formatPct(42.4)).toBe('42%')
    expect(formatSegmentRange(47, 410)).toBe('47 ms a 410 ms')
    expect(formatSegmentRange(1000, 0)).toBe('mais de 1 s')
  })

  it('mostra só a hora em períodos curtos e o dia nos longos', () => {
    const at = '2026-12-27T15:00:00Z'
    expect(pointLabelFor('2026-12-27T10:00:00Z', '2026-12-27T16:00:00Z')(at)).toMatch(
      /^\d{2}:\d{2}$/
    )
    expect(pointLabelFor('2026-12-20T10:00:00Z', '2026-12-27T16:00:00Z')(at)).toMatch(
      /^\d{2}\/\d{2}, \d{2}:\d{2}$/
    )
    // 24 horas passam pela meia-noite: sem o dia, as duas pontas do eixo ficariam iguais.
    expect(pointLabelFor('2026-12-26T15:00:00Z', '2026-12-27T15:00:00Z')(at)).toMatch(
      /^\d{2}\/\d{2}, /
    )
    expect(formatSince(at, '2026-12-27T15:05:00Z')).toMatch(/^às \d{2}:\d{2}$/)
    expect(formatSince('2026-12-25T15:00:00Z', at)).toMatch(/^em \d{2}\/\d{2}, \d{2}:\d{2}$/)
    expect(formatWhen('invalida')).toBe('')
    expect(formatWhen(null)).toBe('')
    expect(periodLabel('2026-12-27T15:00:00Z', '2026-12-27T15:05:00Z')).toMatch(
      /^\d{2}\/\d{2}, \d{2}:\d{2} a \d{2}:\d{2}$/
    )
    expect(periodLabel('2026-12-25T15:00:00Z', '2026-12-27T15:05:00Z')).toMatch(/ a \d{2}\/\d{2}, /)
  })
})
