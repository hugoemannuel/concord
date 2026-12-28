import type { ProposalStatus } from '../../proposals/api/proposals'
import { proposalsStat } from './hub'

const list = (...status: ProposalStatus[]) => status.map((s) => ({ status: s }))

describe('proposalsStat', () => {
  it('nada enquanto o quadro não carregou', () => {
    expect(proposalsStat([], false)).toBeNull()
  })
  it('conta só as que estão em votação', () => {
    expect(proposalsStat(list('voting', 'done', 'voting'), true)).toBe('2 em votação')
    expect(proposalsStat(list('voting'), true)).toBe('1 em votação')
    expect(proposalsStat(list('done'), true)).toBe('Nenhuma em votação')
  })
})
