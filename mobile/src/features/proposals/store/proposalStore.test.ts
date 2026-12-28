import * as SecureStore from 'expo-secure-store'
import { useAuthStore, type User } from '../../auth/store/authStore'
import { listProposals, removeProposalVote, setProposalStatus, voteProposal } from '../api/proposals'
import { proposalFixture as card } from '../lib/proposalFixture'
import { useProposalStore } from './proposalStore'

jest.mock('expo-secure-store')
jest.mock('../api/proposals')

const store = () => useProposalStore.getState()
const board = (over = {}) => ({ proposals: [card()], is_tech: false, ...over })

beforeEach(() => {
  jest.resetAllMocks()
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null)
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue(undefined)
  store().reset()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'eu' } as User })
})

describe('proposalStore: leitura', () => {
  it('só a primeira carga mostra o carregando; um quadro vazio de verdade não volta a ele', async () => {
    jest.mocked(listProposals).mockResolvedValue(board({ proposals: [] }))
    const first = store().fetchProposals()
    expect(store().loading).toBe(true)
    await first
    expect(store()).toMatchObject({ loading: false, loaded: true, failed: false })
    const seen: boolean[] = []
    const stop = useProposalStore.subscribe((s) => seen.push(s.loading))
    await store().fetchProposals()
    stop()
    expect(seen.some(Boolean)).toBe(false)
  })

  it('erro de rede marca a falha e mantém o que já estava na tela', async () => {
    jest.mocked(listProposals).mockResolvedValueOnce(board()).mockRejectedValueOnce(new Error('x'))
    await store().fetchProposals()
    await store().fetchProposals()
    expect(store()).toMatchObject({ failed: true, loading: false, loaded: true })
    expect(store().proposals).toHaveLength(1)
  })

  it('a resposta que chega depois de sair da conta é descartada', async () => {
    jest.mocked(listProposals).mockImplementation(async () => {
      useAuthStore.setState({ status: 'signedOut', user: null })
      return board()
    })
    await store().fetchProposals()
    expect(store().proposals).toEqual([])
  })
})

describe('proposalStore: última visita', () => {
  it('sem nada salvo começa agora e grava; com valor salvo, usa o salvo', async () => {
    jest.mocked(listProposals).mockResolvedValue(board())
    await store().fetchProposals()
    expect(store().lastSeenAt).toBeGreaterThan(0)
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('salinha.proposals.lastSeen.eu', String(store().lastSeenAt))

    store().reset()
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('123')
    await store().fetchProposals()
    expect(store().lastSeenAt).toBe(123)
  })
})

describe('proposalStore: ações', () => {
  beforeEach(() => useProposalStore.setState({ proposals: [card(), card({ id: 'p2', status: 'proposed' })], loaded: true }))
  const p2 = () => store().proposals.find((p) => p.id === 'p2')

  it('votar troca o card; retirar o voto apaga o meu voto', async () => {
    jest.mocked(voteProposal).mockResolvedValue(card({ yes_votes: 1, my_vote: true }))
    await store().vote('p1', true)
    expect(store().proposals[0]).toMatchObject({ yes_votes: 1, my_vote: true })
    jest.mocked(removeProposalVote).mockResolvedValue(card())
    await store().removeVote('p1')
    expect(store().proposals[0].my_vote).toBeNull()
  })

  it('mover muda na hora e volta se o servidor recusar', async () => {
    let refuse: (err: Error) => void = () => {}
    jest.mocked(setProposalStatus).mockReturnValue(new Promise((_, reject) => (refuse = reject)))
    const moving = store().setStatus('p2', 'done')
    expect(p2()?.status).toBe('done')
    refuse(new Error('não'))
    await expect(moving).rejects.toThrow('não')
    expect(p2()?.status).toBe('proposed')
  })

  it('tempo real: atualiza sem perder o meu voto, cria e apaga', () => {
    useProposalStore.setState({ proposals: [card({ my_vote: true })] })
    store().handleWsEvent({ type: 'proposal:update', payload: card({ yes_votes: 5 }) })
    expect(store().proposals[0]).toMatchObject({ yes_votes: 5, my_vote: true })
    store().handleWsEvent({ type: 'proposal:create', payload: card({ id: 'novo' }) })
    store().handleWsEvent({ type: 'proposal:delete', payload: { id: 'p1' } })
    expect(store().proposals.map((p) => p.id)).toEqual(['novo'])
    store().handleWsEvent({ type: 'proposal:delete', payload: undefined })
    expect(store().proposals).toHaveLength(1)
  })
})
