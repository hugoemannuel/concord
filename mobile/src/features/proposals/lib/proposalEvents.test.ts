import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { presentInApp } from '../../notifications/lib/expoPush'
import { listProposalMentions, listProposals } from '../api/proposals'
import { useMentionStore } from '../store/mentionStore'
import { useProposalStore } from '../store/proposalStore'
import { proposalFixture as card } from './proposalFixture'
import { startProposalEvents } from './proposalEvents'

jest.mock('expo-secure-store')
jest.mock('../api/proposals')
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: () => () => {} }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn() }))
jest.mock('../../notifications/lib/expoPush', () => ({ presentInApp: jest.fn().mockResolvedValue(undefined) }))

const mention = { proposal_id: 'p1', comment_id: 'c1', proposal_title: 'Modo claro', author_name: 'Bia', snippet: 'olha @ana', created_at: '' }
let emit: (event: WsEvent) => void = () => {}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(onWsEvent).mockImplementation((listener) => {
    emit = listener
    return () => {}
  })
  jest.mocked(listProposals).mockResolvedValue({ proposals: [card()], is_tech: false })
  jest.mocked(listProposalMentions).mockResolvedValue([])
  useMentionStore.getState().reset()
  useProposalStore.getState().reset()
  startProposalEvents()
})

describe('startProposalEvents', () => {
  it('ao entrar carrega o quadro e as menções', () => {
    expect(listProposals).toHaveBeenCalled()
    expect(listProposalMentions).toHaveBeenCalled()
  })

  it('me marcaram: notificação que abre a proposta, e conta no selo', () => {
    emit({ type: 'proposal:mention', payload: mention })
    expect(presentInApp).toHaveBeenCalledWith({
      title: 'Bia te marcou em "Modo claro"',
      body: 'olha @ana',
      data: { type: 'proposal_mention', proposal_id: 'p1', in_app: true }
    })
    expect(useMentionStore.getState().pending).toHaveLength(1)
  })

  it('com a proposta aberta na tela não avisa', () => {
    useMentionStore.getState().view('p1')
    emit({ type: 'proposal:mention', payload: mention })
    expect(presentInApp).not.toHaveBeenCalled()
  })

  it('arquivar por outra pessoa tira do quadro; evento de outra feature é ignorado', () => {
    useProposalStore.setState({ proposals: [card()] })
    emit({ type: 'message:create', payload: { id: 'p1' } })
    expect(useProposalStore.getState().proposals).toHaveLength(1)
    emit({ type: 'proposal:archive', payload: { ids: ['p1'] } })
    expect(useProposalStore.getState().proposals).toHaveLength(0)
  })
})
