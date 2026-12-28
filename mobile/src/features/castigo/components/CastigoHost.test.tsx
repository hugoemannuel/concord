import { render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { currentCastigoVote } from '../api/castigos'
import { useCastigoStore } from '../store/castigoStore'
import { CastigoHost } from './CastigoHost'

let mockPath = '/'
jest.mock('expo-router', () => ({ usePathname: () => mockPath }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn(() => () => {}) }))
jest.mock('../api/castigos', () => ({ listCastigos: jest.fn().mockResolvedValue([]), currentCastigoVote: jest.fn(), castCastigoVote: jest.fn() }))

beforeEach(() => {
  mockPath = '/'
  useCastigoStore.setState({ byServer: {}, votes: {} })
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', serverId: 's1', name: 'Geral' })
  jest.mocked(currentCastigoVote).mockResolvedValue({
    id: 'v1', call_id: 'c1', server_id: 's1', target_id: 'ana', initiator_id: 'bia', effects: { speak: true, connect: false, listen: false },
    duration: 300, voters: ['eu', 'bia'], yes: ['bia'], no: [], needed: 2, expires_at: new Date(Date.now() + 60_000).toISOString(), status: 'open'
  })
})

describe('CastigoHost', () => {
  it('a votação da chamada aparece em qualquer tela, com o Sim e o Não', async () => {
    await render(<CastigoHost />)
    expect(await screen.findByRole('button', { name: 'Sim' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Não' })).toBeOnTheScreen()
  })

  it.each([
    ['na tela da chamada (que já mostra a dela)', () => void (mockPath = '/chamada')],
    ['fora de chamada', () => useCallSessionStore.getState().reset()]
  ])('%s, não aparece', async (_, arrange) => {
    arrange()
    await render(<CastigoHost />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
