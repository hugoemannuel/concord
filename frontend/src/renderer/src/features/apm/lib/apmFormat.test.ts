import { describe, expect, it } from 'vitest'
import { formatDuration, formatRate, formatSegmentRange, formatTimeTick } from './apmFormat'

describe('apmFormat', () => {
  it('formata durações em ms e s', () => {
    expect(formatDuration(0)).toBe('0 ms')
    expect(formatDuration(12.34)).toBe('12.3 ms')
    expect(formatDuration(456.2)).toBe('456 ms')
    expect(formatDuration(1420)).toBe('1.4 s')
    expect(formatDuration(12500)).toBe('13 s')
  })

  it('formata taxas e segmentos', () => {
    expect(formatRate(0)).toBe('0 /min')
    expect(formatRate(1618.4)).toContain('/min')
    expect(formatRate(12.34)).toContain('/min')
    expect(formatSegmentRange(47, 410)).toBe('47 ms – 410 ms')
    expect(formatSegmentRange(1000, 0)).toBe('1.0 s+')
  })

  it('formata rótulo de horário', () => {
    expect(formatTimeTick('invalida', '6h')).toBe('')
    expect(formatTimeTick('2026-12-27T12:00:00Z', '6h')).toMatch(/\d{2}:\d{2}/)
    expect(formatTimeTick('2026-12-27T12:00:00Z', '7d')).toMatch(/\d{2}\/\d{2}/)
  })
})
