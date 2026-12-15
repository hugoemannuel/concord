import { conductWarning } from './conductWarning'

describe('conductWarning', () => {
  it('sem registro (ou servidor antigo): nada', () => {
    expect(conductWarning(undefined)).toBeNull()
    expect(conductWarning(0)).toBeNull()
  })
  it('singular e plural, apontando para o app do computador', () => {
    expect(conductWarning(1)).toBe('Tem 1 registro de má conduta. Veja os detalhes e as provas no app do computador antes de decidir.')
    expect(conductWarning(3)).toContain('Tem 3 registros de má conduta.')
  })
})
