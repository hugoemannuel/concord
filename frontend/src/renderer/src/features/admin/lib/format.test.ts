import { describe, expect, it } from 'vitest'
import { clockLabel, countLabel, dateLabel, dateTimeLabel, plural, relativeLabel } from './format'

describe('countLabel', () => {
  it('separa os milhares como no Brasil', () => {
    expect(countLabel(0)).toBe('0')
    expect(countLabel(1234567)).toBe('1.234.567')
  })
})

describe('plural', () => {
  it('um e muitos', () => {
    expect(plural(1, 'chamada', 'chamadas')).toBe('1 chamada')
    expect(plural(0, 'chamada', 'chamadas')).toBe('0 chamadas')
    expect(plural(2000, 'membro', 'membros')).toBe('2.000 membros')
  })
})

describe('datas', () => {
  const iso = '2026-12-14T13:05:00Z'
  it('dia, dia e hora, e só a hora', () => {
    expect(dateLabel(iso, 'UTC')).toBe('14/12/2026')
    expect(dateTimeLabel(iso, 'UTC')).toBe('14/12/2026 13:05')
    expect(clockLabel(iso, 'UTC')).toBe('13:05')
  })
})

describe('relativeLabel', () => {
  const now = new Date('2026-12-14T12:00:00Z')
  const ago = (ms: number): string => new Date(now.getTime() - ms).toISOString()
  it('do mais recente ao mais velho', () => {
    expect(relativeLabel(ago(20_000), now)).toBe('agora')
    expect(relativeLabel(ago(5 * 60_000), now)).toBe('há 5 min')
    expect(relativeLabel(ago(3 * 3_600_000), now)).toBe('há 3 h')
    expect(relativeLabel(ago(26 * 3_600_000), now)).toBe('há 1 dia')
    expect(relativeLabel(ago(3 * 86_400_000), now)).toBe('há 3 dias')
  })
  it('mais de 30 dias vira a data', () => {
    expect(relativeLabel('2026-10-01T12:00:00Z', now, 'UTC')).toBe('em 01/10/2026')
  })
  it('relógio adiantado não dá tempo negativo', () => {
    expect(relativeLabel('2026-12-14T12:05:00Z', now)).toBe('agora')
  })
})
