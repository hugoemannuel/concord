import { act, cleanup, render, screen } from '@testing-library/react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { boostRank } from '../lib/boost'
import { useBoostStore } from '../store/boostStore'
import { BoostBanner } from './BoostBanner'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))

const boost = (callId: string, percent: number, eligible = 3) => act(async () => mockWs?.({ type: 'voice:boost', payload: { call_id: callId, percent, eligible } }))

describe('BoostBanner', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    useBoostStore.getState().reset()
    useCallSessionStore.setState({ phase: 'active', callId: 'c1' })
    useVoiceControlsStore.setState({ muted: false, deafened: false })
  })
  afterEach(async () => {
    await cleanup()
    jest.useRealTimers()
  })

  it('a call ganhou o bônus: a faixa com o rank, o texto, o multiplicador e quantas pessoas; depois some', async () => {
    await render(<BoostBanner />)
    await boost('c1', 200, 4)
    expect(screen.getByLabelText('Buff de XP x2.0: Alright!')).toBeOnTheScreen()
    expect(screen.getByText('A')).toBeOnTheScreen()
    expect(screen.getByText('XP x2.0 · 4 pessoas')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(boostRank(200)!.durationMs))
    expect(screen.queryByLabelText(/Buff de XP/)).toBeNull()
  })

  it('o bônus de outra call, ou eu mutado, não comemora', async () => {
    await render(<BoostBanner />)
    await boost('c2', 200)
    expect(screen.queryByLabelText(/Buff de XP/)).toBeNull()
    await act(async () => useVoiceControlsStore.setState({ muted: true }))
    await boost('c1', 400)
    expect(screen.queryByLabelText(/Buff de XP/)).toBeNull()
  })

  it('saí da call: o bônus dela é descartado', async () => {
    await render(<BoostBanner />)
    await boost('c1', 150)
    expect(useBoostStore.getState().byCall.c1).toBeDefined()
    await act(async () => useCallSessionStore.setState({ phase: 'idle', callId: null }))
    expect(useBoostStore.getState().byCall.c1).toBeUndefined()
    expect(screen.queryByLabelText(/Buff de XP/)).toBeNull()
  })
})
