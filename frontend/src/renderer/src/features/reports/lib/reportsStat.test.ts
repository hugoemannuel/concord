import { describe, expect, it } from 'vitest'
import { salinhaReportsStat } from './reportsStat'

describe('salinhaReportsStat', () => {
  it('formata contagem de denúncias em aberto', () => {
    expect(salinhaReportsStat(false, 0)).toBeNull()
    expect(salinhaReportsStat(true, 0)).toBe('Nenhuma em aberto')
    expect(salinhaReportsStat(true, 1)).toBe('1 em aberto')
    expect(salinhaReportsStat(true, 3)).toBe('3 em aberto')
  })
})
