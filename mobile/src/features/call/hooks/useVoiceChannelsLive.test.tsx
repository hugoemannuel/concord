import { act, renderHook } from '@testing-library/react-native'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { useVoiceChannelsLive } from './useVoiceChannelsLive'

const mockList = jest.fn()
jest.mock('../api/calls', () => ({ listServerCalls: (id: string) => mockList(id) }))
let mockReconnect: (() => void) | null = null
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (l: () => void) => {
    mockReconnect = l
    return jest.fn()
  }
}))
let mockWs: ((e: { type: string; payload?: unknown }) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (l: (e: { type: string; payload?: unknown }) => void) => {
    mockWs = l
    return jest.fn()
  }
}))

const call = (serverId: string) => ({ id: `k-${serverId}`, type: 'channel', channel_id: `v-${serverId}`, server_id: serverId, initiator_id: 'u1', status: 'active' })
const person = (id: string) => ({ user_id: id, username: id, display_name: id })
const names = (serverId: string) => useVoiceChannelsStore.getState().channels[`v-${serverId}`]?.participants.map((p) => p.user_id)

beforeEach(() => {
  jest.clearAllMocks()
  useVoiceChannelsStore.getState().reset()
  mockList.mockImplementation(async (id: string) => [{ call: call(id), participants: [person('ana')] }])
})

describe('useVoiceChannelsLive', () => {
  it('lê cada servidor uma vez e segue pelos eventos, sem perguntar de novo', async () => {
    await renderHook(() => useVoiceChannelsLive(['s1', 's2']))
    expect(mockList.mock.calls).toEqual([['s1'], ['s2']])
    await act(async () => mockWs?.({ type: 'call:channel_joined', payload: { call: call('s2'), participant: person('bia') } }))
    expect(names('s2')).toEqual(['ana', 'bia'])
    expect(mockList).toHaveBeenCalledTimes(2)
  })

  it('reconectou: relê tudo; permissão mudou: só aquele servidor; falha mantém a lista de antes', async () => {
    await renderHook(() => useVoiceChannelsLive(['s1', 's2']))
    mockList.mockRejectedValue(new Error('rede'))
    await act(async () => mockReconnect?.())
    expect(mockList).toHaveBeenCalledTimes(4)
    expect(names('s1')).toEqual(['ana'])
    await act(async () => mockWs?.({ type: 'server:permissions:invalidate', payload: { server_id: 's2' } }))
    expect(mockList).toHaveBeenCalledTimes(5)
    expect(mockList).toHaveBeenLastCalledWith('s2')
  })
})
