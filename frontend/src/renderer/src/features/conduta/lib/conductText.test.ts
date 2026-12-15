import { describe, expect, it } from 'vitest'
import { actionLabel, banRecordsOf, historyLimitNote, historyWarning, recordDate } from './conductText'

describe('conductText', () => {
  it('nomeia a ação', () => {
    expect(actionLabel('ban')).toBe('Banimento')
    expect(actionLabel('kick')).toBe('Expulsão')
  })
  it('data no formato do Brasil', () => {
    expect(recordDate('2026-12-14T15:00:00Z')).toBe('14/12/2026')
  })
  it('aviso no singular e no plural', () => {
    expect(historyWarning(1)).toBe('Tem 1 registro de má conduta.')
    expect(historyWarning(3)).toBe('Tem 3 registros de má conduta.')
  })
  it('acha os registros de banimento da pessoa', () => {
    const records = [
      { id: 'k', user_id: 'u1', action: 'kick' as const },
      { id: 'b', user_id: 'u1', action: 'ban' as const },
      { id: 'b2', user_id: 'u1', action: 'ban' as const }
    ]
    expect(banRecordsOf(records, 'u1').map((r) => r.id)).toEqual(['b', 'b2'])
    expect(banRecordsOf(records, 'u2')).toEqual([])
    expect(banRecordsOf(null, 'u1')).toEqual([])
  })
  it('avisa quando a lista corta registros', () => {
    expect(historyLimitNote(25, 20)).toBe('Mostrando os 20 mais recentes.')
    expect(historyLimitNote(2, 2)).toBeNull()
  })
})
