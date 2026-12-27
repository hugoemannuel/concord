import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WsEvent } from '../../../shared/api/ws'

const h = vi.hoisted(() => ({
  wsListener: null as ((e: WsEvent) => void) | null
}))

vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (listener: (e: WsEvent) => void) => {
    h.wsListener = listener
    return () => {
      h.wsListener = null
    }
  }
}))
vi.mock('../../call/store/callStore', async () => {
  const { create } = await import('zustand')
  return { useCallStore: create(() => ({ callId: 'c1' as string | null })) }
})
vi.mock('../../auth/store/authStore', async () => {
  const { create } = await import('zustand')
  return { useAuthStore: create(() => ({ user: { id: 'eu' } as { id: string } | null })) }
})

import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useXpStatusStore } from '../store/xpStatusStore'
import { startXpStatus } from './xpStatusStart'

describe('startXpStatus', () => {
  let stop: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    useXpStatusStore.getState().reset()
    useCallStore.setState({ callId: 'c1' })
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
})
