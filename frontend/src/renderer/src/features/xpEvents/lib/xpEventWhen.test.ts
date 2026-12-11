import { describe, expect, it } from 'vitest'
import { formatXpEventWhen } from './xpEventWhen'

const TZ = 'America/Sao_Paulo'
const when = (starts_at: string, ends_at: string): string =>
  formatXpEventWhen({ starts_at, ends_at }, TZ)

describe('formatXpEventWhen', () => {
  it('no mesmo dia: dia e faixa de horas, minutos só quando há', () => {
    expect(when('2026-12-12T22:00:00Z', '2026-12-13T01:00:00Z')).toBe('sáb 12/12, 19h–22h')
    expect(when('2026-12-12T03:00:00Z', '2026-12-12T07:00:00Z')).toBe('sáb 12/12, 0h–4h')
    expect(when('2026-12-12T23:15:00Z', '2026-12-13T00:15:00Z')).toBe('sáb 12/12, 20h15–21h15')
  })

  it('meia-noite a meia-noite: o dia todo', () => {
    expect(when('2026-12-25T03:00:00Z', '2026-12-26T03:00:00Z')).toBe('sex 25/12, o dia todo')
  })

  it('mais de um dia: primeiro e último dia', () => {
    expect(when('2026-12-12T03:00:00Z', '2026-12-14T03:00:00Z')).toBe('sáb 12/12 a dom 13/12')
  })
})
