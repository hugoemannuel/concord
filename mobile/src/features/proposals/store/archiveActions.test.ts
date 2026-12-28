import { useToastStore } from '../../../shared/store/toastStore'
import { archiveAllProposals, archiveProposal, unarchiveProposal } from '../api/archive'
import { proposalFixture as card } from '../lib/proposalFixture'
import { archiveAllWithToast, archiveWithUndo, unarchiveWithToast } from './archiveActions'
import { useProposalStore } from './proposalStore'

jest.mock('expo-secure-store')
jest.mock('../api/archive')
jest.mock('../api/proposals')

const toast = () => useToastStore.getState().current

beforeEach(() => {
  jest.resetAllMocks()
  useToastStore.setState({ current: null })
  useProposalStore.setState({ proposals: [card({ status: 'done' })] })
})

describe('archiveWithUndo', () => {
  it('avisa com "Desfazer", que desarquiva o mesmo card', async () => {
    jest.mocked(archiveProposal).mockResolvedValue(card())
    jest.mocked(unarchiveProposal).mockResolvedValue(card({ status: 'done' }))
    expect(await archiveWithUndo('p1')).toBe(true)
    expect(useProposalStore.getState().proposals).toEqual([])
    expect(toast()).toMatchObject({ text: '1 proposta arquivada', tone: 'info', action: { label: 'Desfazer' } })
    toast()?.action?.run()
    expect(unarchiveProposal).toHaveBeenCalledWith('p1')
  })

  it('erro vira aviso de erro, sem "Desfazer"; sem mensagem usa o texto padrão', async () => {
    jest.mocked(archiveProposal).mockRejectedValueOnce(new Error('proibido')).mockRejectedValueOnce('x')
    expect(await archiveWithUndo('p1')).toBe(false)
    expect(toast()).toMatchObject({ text: 'proibido', tone: 'error', action: undefined })
    await archiveWithUndo('p1')
    expect(toast()?.text).toBe('Não foi possível arquivar a proposta.')
  })
})

describe('archiveAllWithToast e unarchiveWithToast', () => {
  it('diz quantas foram arquivadas, ou que não havia nada', async () => {
    jest.mocked(archiveAllProposals).mockResolvedValueOnce(['a', 'b', 'c']).mockResolvedValueOnce([])
    expect(await archiveAllWithToast('done')).toBe(true)
    expect(toast()?.text).toBe('3 propostas arquivadas')
    await archiveAllWithToast('rejected')
    expect(toast()?.text).toBe('Nada para arquivar')
  })

  it('desarquivar avisa o sucesso e a falha', async () => {
    jest.mocked(unarchiveProposal).mockResolvedValueOnce(card()).mockRejectedValueOnce(new Error('não'))
    expect(await unarchiveWithToast('p1')).toBe(true)
    expect(toast()?.text).toBe('Proposta devolvida ao quadro')
    expect(await unarchiveWithToast('p1')).toBe(false)
    expect(toast()).toMatchObject({ text: 'não', tone: 'error' })
  })
})
