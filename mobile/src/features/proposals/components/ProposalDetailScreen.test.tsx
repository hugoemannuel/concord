import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { createProposalComment, deleteProposal, listProposalComments, listProposals, setProposalStatus } from '../api/proposals'
import { commentFixture, proposalFixture } from '../lib/proposalFixture'
import { useCommentStore } from '../store/commentStore'
import { useMentionStore } from '../store/mentionStore'
import { useProposalStore } from '../store/proposalStore'
import { ProposalDetailScreen } from './ProposalDetailScreen'

jest.mock('expo-secure-store')
jest.mock('expo-router', () => ({ useIsFocused: () => true }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/proposals')

const card = proposalFixture({ id: 'p1', title: 'Modo claro', status: 'proposed', author_id: 'ana', author_name: 'Ana' })
const hello = commentFixture({ id: 'c1', proposal_id: 'p1', author_id: 'bia', author_name: 'Bia', body: 'Quero muito' })

const onBack = jest.fn()
const open = async () => {
  await render(<ProposalDetailScreen proposalId="p1" onBack={onBack} onEdit={jest.fn()} />)
  await act(async () => {})
}
const press = (name: string | RegExp) => act(async () => fireEvent.press(screen.getByRole('button', { name })))

beforeEach(() => {
  jest.clearAllMocks()
  useNetworkStore.setState({ online: true })
  useToastStore.setState(useToastStore.getInitialState(), true)
  useCommentStore.getState().reset()
  useMentionStore.getState().reset()
  useProposalStore.getState().reset()
  useProposalStore.setState({ proposals: [card], loaded: true })
  useAuthStore.setState({ user: { id: 'eu', username: 'eu' } as never })
  jest.mocked(listProposalComments).mockResolvedValue([hello])
  jest.mocked(listProposals).mockResolvedValue({ proposals: [card], is_tech: false })
})

describe('ProposalDetailScreen', () => {
  it('mostra a proposta e a conversa; quem não é do time tech não vê as ações dele', async () => {
    await open()
    expect(screen.getByText('Modo claro')).toBeOnTheScreen()
    expect(screen.getByText('Comentários (1)')).toBeOnTheScreen()
    expect(screen.getByText('Quero muito')).toBeOnTheScreen()
    expect(screen.getByText('Ninguém ainda')).toBeOnTheScreen()
    expect(screen.queryByText('Quero desenvolver')).toBeNull()
    expect(useMentionStore.getState().viewing).toBe('p1')
  })

  it('comentar respondendo manda a resposta, limpa o campo e tira a barra', async () => {
    jest.mocked(createProposalComment).mockResolvedValue(commentFixture({ id: 'c2', proposal_id: 'p1', author_id: 'eu', body: 'Eu também' }))
    await open()
    await press('Ações do comentário de Bia')
    await act(async () => fireEvent.press(screen.getByText('Responder')))
    expect(screen.getByLabelText('Cancelar resposta')).toBeOnTheScreen()
    await act(async () => fireEvent.changeText(screen.getByLabelText('Escrever comentário'), ' Eu também '))
    await press('Comentar')
    expect(createProposalComment).toHaveBeenCalledWith('p1', 'Eu também', [], 'c1', [])
    expect(screen.queryByLabelText('Cancelar resposta')).toBeNull()
    expect(screen.getByLabelText('Escrever comentário').props.value).toBe('')
  })

  it('não saiu: diz por quê e o texto fica no campo', async () => {
    jest.mocked(createProposalComment).mockRejectedValue(new ApiError(429, 'x', 'rate_limited'))
    await open()
    await act(async () => fireEvent.changeText(screen.getByLabelText('Escrever comentário'), 'oi'))
    await press('Comentar')
    expect(useToastStore.getState().current?.text).toBe('Calma! Você está comentando rápido demais.')
    expect(screen.getByLabelText('Escrever comentário').props.value).toBe('oi')
  })

  it('comentários não vieram: avisa e tenta de novo', async () => {
    jest.mocked(listProposalComments).mockRejectedValueOnce(new Error('fora'))
    await open()
    expect(screen.getByText('Não foi possível carregar os comentários.')).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(screen.getByText('Quero muito')).toBeOnTheScreen()
  })

  it('a proposta some com ela aberta: volta para o quadro', async () => {
    await open()
    await act(async () => useProposalStore.setState({ proposals: [] }))
    expect(onBack).toHaveBeenCalled()
  })

  it('time tech: pega o card, move pela folha e só exclui depois de confirmar', async () => {
    const mine = { ...card, github_issue_url: 'https://github.com/x/y/issues/7', github_issue_number: 7 }
    useProposalStore.setState({ proposals: [mine], isTech: true })
    jest.mocked(listProposals).mockResolvedValue({ proposals: [mine], is_tech: true })
    jest.mocked(setProposalStatus).mockResolvedValue(mine)
    await open()
    expect(screen.getByText('Issue #7 no GitHub')).toBeOnTheScreen()
    await press('Quero desenvolver')
    expect(jest.mocked(setProposalStatus).mock.lastCall?.slice(0, 2)).toEqual(['p1', 'in_progress'])
    await press('Mover para…')
    await act(async () => fireEvent.press(screen.getByRole('menuitem', { name: 'Concluído' })))
    expect(jest.mocked(setProposalStatus).mock.lastCall?.slice(0, 2)).toEqual(['p1', 'done'])
    expect(screen.queryByRole('menuitem', { name: 'Concluído' })).toBeNull()
    await press('Excluir')
    expect(deleteProposal).not.toHaveBeenCalled()
    expect(screen.getByText('Excluir proposta?')).toBeOnTheScreen()
  })

  it('link antigo: diz que ela não está mais no quadro', async () => {
    useProposalStore.setState({ proposals: [] })
    await open()
    expect(screen.getByText('Esta proposta não está mais no quadro.')).toBeOnTheScreen()
    expect(onBack).not.toHaveBeenCalled()
  })
})
