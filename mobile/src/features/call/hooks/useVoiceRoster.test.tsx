import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { useCallSessionStore } from '../store/callSessionStore'
import { useVoiceListStore } from '../store/voiceListStore'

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

let mockFocused = true
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }))
let mockActive = true
jest.mock('../../profile/hooks/pauseSignals', () => ({ useAppActive: () => mockActive }))

import { useVoiceRoster } from './useVoiceRoster'

const state = (channelId: string) => ({
  call: { id: 'c1', type: 'channel', channel_id: channelId, initiator_id: 'u1', status: 'active' },
  participants: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }]
})

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  mockFocused = true
  mockActive = true
  useCallSessionStore.getState().reset()
  useVoiceListStore.getState().open(null)
  mockList.mockResolvedValue([state('v1')])
})
afterEach(() => jest.useRealTimers())

describe('useVoiceRoster', () => {
  it('carrega quem está nos canais de voz do servidor', async () => {
    const { result } = await renderHook(() => useVoiceRoster('s1'))
    await act(async () => {})
    expect(mockList).toHaveBeenCalledWith('s1')
    expect(result.current.v1[0].display_name).toBe('Ana')
  })

  it('sem servidor selecionado não consulta e devolve vazio', async () => {
    const { result } = await renderHook(() => useVoiceRoster(null))
    expect(mockList).not.toHaveBeenCalled()
    expect(result.current).toEqual({})
  })

  it('atualiza a cada 20 s, ao reconectar e quando a minha chamada muda', async () => {
    await renderHook(() => useVoiceRoster('s1'))
    await act(async () => {})
    await act(async () => {
      jest.advanceTimersByTime(20_000)
    })
    expect(mockList).toHaveBeenCalledTimes(2)
    await act(async () => mockReconnect?.())
    expect(mockList).toHaveBeenCalledTimes(3)
    await act(async () => useCallSessionStore.getState().begin({ callId: 'c9', kind: 'channel', phase: 'connecting', name: 'Geral' }))
    expect(mockList).toHaveBeenCalledTimes(4)
  })

  it('alguém entra, transmite ou sai de um canal de voz: a lista muda na hora, sem buscar de novo', async () => {
    const { result } = await renderHook(() => useVoiceRoster('s1'))
    await act(async () => {})
    await act(async () => mockWs?.({ type: 'call:channel_joined', payload: { call: state('v1').call, participant: { user_id: 'u2', display_name: 'Bia' } } }))
    await act(async () => mockWs?.({ type: 'call:live', payload: { call_id: 'c1', user_id: 'u2', active: true } }))
    expect(result.current.v1.map((p) => [p.display_name, p.live])).toEqual([['Ana', false], ['Bia', true]])
    await act(async () => mockWs?.({ type: 'call:channel_ended', payload: { call_id: 'c1', channel_id: 'v1' } }))
    expect(result.current).toEqual({})
    expect(mockList).toHaveBeenCalledTimes(1)
  })

  it('trocar de servidor não mostra as salas do anterior', async () => {
    const { result, rerender } = await renderHook(({ id }: { id: string }) => useVoiceRoster(id), { initialProps: { id: 's1' } })
    await act(async () => {})
    mockList.mockReturnValue(new Promise(() => {}))
    await rerender({ id: 's2' })
    expect(result.current).toEqual({})
  })

  it.each([
    ['outra tela por cima (a da chamada, um canal)', () => (mockFocused = false), () => (mockFocused = true)],
    ['app em segundo plano numa chamada', () => (mockActive = false), () => (mockActive = true)]
  ])('%s: não consulta; ao voltar, busca na hora', async (_, hide, show) => {
    const { result, rerender } = await renderHook(() => useVoiceRoster('s1'))
    await act(async () => {})
    hide()
    await rerender({})
    await act(async () => {
      jest.advanceTimersByTime(60_000)
    })
    expect(mockList).toHaveBeenCalledTimes(1)
    // A lista de antes continua até a nova chegar: não pisca vazia na volta.
    expect(result.current.v1).toHaveLength(1)

    mockList.mockResolvedValue([])
    show()
    await rerender({})
    await act(async () => {})
    expect(mockList).toHaveBeenCalledTimes(2)
    expect(result.current).toEqual({})
  })

  it('erro de rede mantém a lista anterior', async () => {
    const { result } = await renderHook(() => useVoiceRoster('s1'))
    await act(async () => {})
    mockList.mockRejectedValue(new Error('rede'))
    await act(async () => {
      jest.advanceTimersByTime(20_000)
    })
    expect(result.current.v1).toHaveLength(1)
  })
})
