import { listArchivedProposals } from '../api/archive'
import { listProposals } from '../api/proposals'
import { useArchivedProposalStore } from './archivedProposalStore'
import { useProposalStore } from './proposalStore'
import { refreshArchived, refreshBoard } from './refresh'

jest.mock('expo-secure-store')
jest.mock('../api/proposals')
jest.mock('../api/archive')

beforeEach(() => {
  jest.clearAllMocks()
  useProposalStore.getState().reset()
  useArchivedProposalStore.getState().reset()
})

it('quadro: rejeita quando não veio e passa quando vem', async () => {
  jest.mocked(listProposals).mockRejectedValueOnce(new Error('fora')).mockResolvedValue({ proposals: [], is_tech: false })
  await expect(refreshBoard()).rejects.toThrow()
  await expect(refreshBoard()).resolves.toBeUndefined()
})

it('arquivadas: relê com a busca atual e rejeita quando não vieram', async () => {
  useArchivedProposalStore.setState({ text: 'claro' })
  jest.mocked(listArchivedProposals).mockRejectedValueOnce(new Error('fora')).mockResolvedValue({ proposals: [], has_more: false } as never)
  await expect(refreshArchived()).rejects.toThrow()
  await expect(refreshArchived()).resolves.toBeUndefined()
  expect(listArchivedProposals).toHaveBeenLastCalledWith(0, 'claro')
})
