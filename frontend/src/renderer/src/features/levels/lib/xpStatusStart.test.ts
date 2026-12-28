import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WsEvent } from '../../../shared/api/ws'

const h = vi.hoisted(() => ({
  wsListener: null as ((e: WsEvent) => void) | null,
  sendEvent: vi.fn()
}))

vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (listener: (e: WsEvent) => void) => {
    h.wsListener = listener
    return () => {
      h.wsListener = null
    }
  }
}))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: { getState: () => ({ sendEvent: h.sendEvent }) }
}))
vi.mock('../../call/store/callStore', async () => {
  const { create } = await import('zustand')
  return {
    useCallStore: create(() => ({
      callId: 'c1' as string | null,
      status: 'active',
      muted: false,
      deafened: false,
      voiceStates: {} as Record<string, { muted?: boolean; deafened?: boolean }>
    }))
  }
})
vi.mock('../../auth/store/authStore', async () => {
  const { create } = await import('zustand')
  return { useAuthStore: create(() => ({ user: { id: 'eu' } as { id: string } | null })) }
})

import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useXpStatusStore } from '../store/xpStatusStore'
import { startXpStatus } from './xpStatusStart'
import { VOICE_RESYNC_COOLDOWN_MS } from './xpVoiceSync'

describe('startXpStatus', () => {
  let stop: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    h.sendEvent.mockClear()
    useXpStatusStore.getState().reset()
    useCallStore.setState({
      callId: 'c1',
      status: 'active',
      muted: false,
      deafened: false,
      voiceStates: {}
    })
    useAuthStore.setState({ user: { id: 'eu' } as never })
    stop = startXpStatus()
  })

  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  it('repassa voice:xp_status para o store', () => {
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')
  })

  it('limpa a call anterior ao sair ou trocar de call', () => {
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } })
    useCallStore.setState({ callId: 'c2' })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()
  })

  it('reseta o store ao deslogar', () => {
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } })
    useAuthStore.setState({ user: null })
    expect(useXpStatusStore.getState().pausedByCall).toEqual({})
  })

  it('limpa pausa muted imediatamente ao desmutar ou desensurdecer, sem mexer em afk', () => {
    useCallStore.setState({ muted: true })
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'muted' } })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('muted')

    useCallStore.setState({ muted: false })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()

    useCallStore.setState({ muted: true })
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } })
    useCallStore.setState({ muted: false })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')
  })

  it('reenvia call:voice com cooldown quando o servidor diz muted mas o cliente está aberto', () => {
    const ev: WsEvent = {
      type: 'voice:xp_status',
      payload: { call_id: 'c1', earning: false, reason: 'muted' }
    }
    h.wsListener?.(ev)
    expect(h.sendEvent).toHaveBeenCalledTimes(1)
    expect(h.sendEvent).toHaveBeenCalledWith('call:voice', {
      call_id: 'c1',
      muted: false,
      deafened: false
    })

    // Dentro do cooldown não repete; depois dele pode reenviar de novo.
    h.wsListener?.(ev)
    expect(h.sendEvent).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(VOICE_RESYNC_COOLDOWN_MS)
    h.wsListener?.(ev)
    expect(h.sendEvent).toHaveBeenCalledTimes(2)
  })

  it('não reenvia call:voice quando o cliente realmente está mutado', () => {
    useCallStore.setState({ muted: true })
    h.wsListener?.({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'muted' } })
    expect(h.sendEvent).not.toHaveBeenCalled()
  })

  it('reenvia call:voice quando voiceStates do servidor diverge do estado local', () => {
    useCallStore.setState({ voiceStates: { eu: { muted: true, deafened: false } } })
    expect(h.sendEvent).toHaveBeenCalledWith('call:voice', {
      call_id: 'c1',
      muted: false,
      deafened: false
    })

    // Quando o servidor já concorda com o local, não reenvia.
    h.sendEvent.mockClear()
    vi.advanceTimersByTime(VOICE_RESYNC_COOLDOWN_MS)
    useCallStore.setState({ voiceStates: { eu: { muted: false, deafened: false } } })
    expect(h.sendEvent).not.toHaveBeenCalled()
  })
})
