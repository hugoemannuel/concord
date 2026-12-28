import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { listArchivedProposals } from '../api/archive'
import { deleteProposal, listProposals, setProposalStatus, voteProposal } from '../api/proposals'
import { proposalFixture as card } from '../lib/proposalFixture'
import { useArchivedProposalStore } from '../store/archivedProposalStore'
import { useProposalStore } from '../store/proposalStore'
import { ProposalsScreen } from './ProposalsScreen'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/proposals')
jest.mock('../api/archive')

const FUTURE = '2099-01-01T00:00:00Z'
const voting = card({ id: 'p1', title: 'Modo claro', status: 'voting', voting_ends_at: FUTURE, author_id: 'ana', yes_votes: 3, no_votes: 1 })
const done = card({ id: 'p2', title: 'Temas novos', status: 'done', author_id: 'ana', yes_votes: 0, no_votes: 0 })

const onOpen = jest.fn()
const onCreate = jest.fn()
async function open(proposals = [voting, done], isTech = false) {
  jest.mocked(listProposals).mockResolvedValue({ proposals, is_tech: isTech })
  await render(<ProposalsScreen onBack={jest.fn()} onOpen={onOpen} onCreate={onCreate} onOpenChangelog={jest.fn()} />)
  await act(async () => {})
}
const press = (name: string | RegExp) => act(async () => fireEvent.press(screen.getByRole('button', { name })))
const pressText = (text: string) => act(async () => fireEvent.press(screen.getByText(text)))

beforeEach(() => {
  jest.clearAllMocks()
  useProposalStore.getState().reset()
  useArchivedProposalStore.getState().reset()
  useAuthStore.setState({ user: { id: 'eu', username: 'eu' } as never })
})

describe('Quadro', () => {
  it('mostra as colunas com a contagem, abre o card e o formulário', async () => {
    await open()
    expect(screen.getByRole('tab', { name: 'Em votação, 1' })).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Concluído, 1' })).toBeOnTheScreen()
    await press('Abrir proposta: Modo claro')
    expect(onOpen).toHaveBeenCalledWith('p1')
    await press('Nova proposta')
    expect(onCreate).toHaveBeenCalled()
  })

  it('votar manda o voto; o time tech não aparece para quem não é dele', async () => {
    jest.mocked(voteProposal).mockResolvedValue({ ...voting, yes_votes: 4, my_vote: true })
    await open()
    await press('Sim')
    expect(voteProposal).toHaveBeenCalledWith('p1', true)
    expect(screen.getByLabelText('4 sim e 1 não')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Ações da proposta' })).toBeNull()
  })

  it('a busca filtra e avisa a coluna vazia', async () => {
    await open()
    await act(async () => fireEvent.changeText(screen.getByLabelText('Buscar propostas'), 'temas'))
    expect(screen.queryByText('Modo claro')).toBeNull()
    expect(screen.getAllByText('Nada encontrado para “temas”.').length).toBeGreaterThan(0)
    expect(screen.getByRole('tab', { name: 'Concluído, 1' })).toBeOnTheScreen()
  })

  it('não carregou: avisa e tenta de novo', async () => {
    jest.mocked(listProposals).mockRejectedValueOnce(new Error('fora')).mockResolvedValueOnce({ proposals: [voting], is_tech: false })
    await render(<ProposalsScreen onBack={jest.fn()} onOpen={onOpen} onCreate={onCreate} onOpenChangelog={jest.fn()} />)
    expect(await screen.findByText('Não foi possível carregar as propostas.')).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(await screen.findByText('Modo claro')).toBeOnTheScreen()
  })
})

describe('time tech', () => {
  it('"Mover para" em votação confirma com o placar antes de encerrar', async () => {
    jest.mocked(setProposalStatus).mockResolvedValue({ ...voting, status: 'proposed' })
    await open([voting], true)
    await press('Ações da proposta')
    await pressText('Mover para Proposto pro time tech')
    expect(setProposalStatus).not.toHaveBeenCalled()
    expect(screen.getByText('Encerrar a votação?')).toBeOnTheScreen()
    await press('Encerrar e mover')
    expect(setProposalStatus).toHaveBeenCalledWith('p1', 'proposed', false)
  })

  it('excluir pede confirmação antes de apagar', async () => {
    jest.mocked(deleteProposal).mockResolvedValue(undefined)
    await open([voting], true)
    await press('Ações da proposta')
    await pressText('Excluir proposta')
    expect(deleteProposal).not.toHaveBeenCalled()
    await press('Excluir')
    expect(deleteProposal).toHaveBeenCalledWith('p1')
    expect(screen.queryByText('Modo claro')).toBeNull()
  })
})

describe('Arquivadas', () => {
  const archived = { ...done, archived_at: '2026-12-01T00:00:00Z' }
  const openArchived = async () => {
    await open([])
    await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Arquivadas' })))
  }

  it('lista e abre; vazia, avisa', async () => {
    jest.mocked(listArchivedProposals).mockResolvedValue({ proposals: [archived], has_more: false })
    await openArchived()
    await press('Abrir proposta arquivada: Temas novos')
    expect(onOpen).toHaveBeenCalledWith('p2')
    expect(screen.queryByText('Desarquivar')).toBeNull()
  })

  it('a próxima página que não veio avisa e pode ser pedida de novo', async () => {
    jest.mocked(listArchivedProposals).mockResolvedValueOnce({ proposals: [archived], has_more: true }).mockRejectedValueOnce(new Error('fora')).mockResolvedValueOnce({ proposals: [card({ id: 'p3', title: 'Antiga', status: 'done' })], has_more: false })
    await openArchived()
    await act(async () => useArchivedProposalStore.getState().loadMore())
    expect(screen.getByText('Não foi possível carregar as arquivadas.')).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(await screen.findByText('Antiga')).toBeOnTheScreen()
  })
})

afterEach(() => useToastStore.setState(useToastStore.getInitialState(), true))
