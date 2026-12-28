import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { listProposalMentions, markProposalMentionsSeen, type PendingProposalMention } from '../api/proposals'
import { useMentionStore } from './mentionStore'

// Menções pendentes nas propostas: um aviso só ao abrir o app (porte de proposalStore.mentions.test do desktop).

jest.mock('expo-secure-store')
jest.mock('../api/proposals')

const store = () => useMentionStore.getState()
const toast = () => useToastStore.getState().current?.text
const mention = (proposal_id: string, comment_id = `c-${proposal_id}`): PendingProposalMention => ({
  proposal_id,
  comment_id,
  proposal_title: `Proposta ${proposal_id}`,
  author_name: 'Ana',
  snippet: 'olha',
  created_at: '2026-10-01T00:00:00Z'
})

beforeEach(() => {
  jest.resetAllMocks()
  store().reset()
  useToastStore.setState({ current: null })
  useAuthStore.setState({ status: 'signedIn' })
})

describe('mentionStore.fetch', () => {
  it('uma menção: avisa com o autor e o título', async () => {
    jest.mocked(listProposalMentions).mockResolvedValue([mention('p1')])
    await store().fetch()
    expect(toast()).toBe('Ana te marcou na proposta "Proposta p1"')
  })

  it('várias: um aviso só; reler com menções já na lista não avisa de novo', async () => {
    jest.mocked(listProposalMentions).mockResolvedValue([mention('p1'), mention('p2')])
    await store().fetch()
    expect(toast()).toBe('Você foi marcado em 2 comentários de propostas')
    useToastStore.setState({ current: null })
    await store().fetch()
    expect(toast()).toBeUndefined()
  })

  it('nenhuma, erro ou sair da conta no meio: não avisa', async () => {
    jest.mocked(listProposalMentions).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('x'))
    await store().fetch()
    await store().fetch()
    jest.mocked(listProposalMentions).mockImplementation(async () => {
      useAuthStore.setState({ status: 'signedOut' })
      return [mention('p1')]
    })
    await store().fetch()
    expect(store().pending).toEqual([])
    expect(toast()).toBeUndefined()
  })
})

describe('mentionStore: vistas e tempo real', () => {
  it('abrir a proposta marca só as dela; se falhar, relê do servidor', async () => {
    useMentionStore.setState({ pending: [mention('p1'), mention('p2')] })
    jest.mocked(markProposalMentionsSeen).mockResolvedValue(undefined)
    await store().markSeen('p1')
    expect(store().pending.map((m) => m.proposal_id)).toEqual(['p2'])
    await store().markSeen('p1')
    expect(markProposalMentionsSeen).toHaveBeenCalledTimes(1)

    jest.mocked(markProposalMentionsSeen).mockRejectedValue(new Error('x'))
    jest.mocked(listProposalMentions).mockResolvedValue([mention('p2')])
    await store().markSeen('p2')
    expect(store().pending).toHaveLength(1)
  })

  it('a mesma menção não conta duas vezes; comentário ou proposta apagados tiram a menção', () => {
    store().handleWsEvent({ type: 'proposal:mention', payload: mention('p1') })
    store().handleWsEvent({ type: 'proposal:mention', payload: mention('p1') })
    store().handleWsEvent({ type: 'proposal:mention', payload: mention('p2') })
    expect(store().pending).toHaveLength(2)
    store().handleWsEvent({ type: 'proposal:comment_delete', payload: { id: 'c-p1', proposal_id: 'p1' } })
    store().handleWsEvent({ type: 'proposal:delete', payload: { id: 'p2' } })
    expect(store().pending).toEqual([])
  })
})
