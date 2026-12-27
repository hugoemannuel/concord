import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  call: {
    type: 'channel',
    status: 'active',
    callId: 'c1' as string | null,
    serverId: 'srv-1' as string | null,
    channelId: 'ch-1' as string | null
  },
  server: {
    currentServer: { id: 'srv-1' } as { id: string } | null,
    channels: [{ id: 'ch-1' }]
  },
  localCanLock: true
}))
const mockGetCallState = vi.hoisted(() => vi.fn())

vi.mock('../store/callStore', () => ({
  useCallStore: (sel: (s: typeof state.call) => unknown) => sel(state.call)
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (sel: (s: typeof state.server) => unknown) => sel(state.server)
}))
vi.mock('../../servers/hooks/useServerAccess', () => ({
  useServerAccess: () => ({ canInChannel: () => state.localCanLock })
}))
vi.mock('../api/calls', () => ({ getCallState: mockGetCallState }))

import { resolveCanLock, startSyncCanLock, syncCanLock, useCanLockCall } from './useCanLockCall'
import { useCallLockAccessStore } from '../store/callLockAccessStore'

function Probe(): React.JSX.Element {
  return createElement('span', null, String(useCanLockCall()))
}

describe('useCanLockCall', () => {
  it('usa permissão local quando o servidor da call está aberto', () => {
    state.server.currentServer = { id: 'srv-1' }
    state.localCanLock = true
    expect(renderToStaticMarkup(createElement(Probe))).toContain('true')
    state.localCanLock = false
    expect(renderToStaticMarkup(createElement(Probe))).toContain('false')
  })

  it('usa valor do store remoto quando o servidor da call não está aberto', () => {
    state.server.currentServer = { id: 'outro' }
    const init = useCallLockAccessStore.getInitialState()
    const prev = { callId: init.callId, serverId: init.serverId, canLock: init.canLock }
    Object.assign(init, { callId: 'c1', serverId: 'srv-1', canLock: true })
    try {
      expect(renderToStaticMarkup(createElement(Probe))).toContain('true')
    } finally {
      Object.assign(init, prev)
    }
  })
})

describe('syncCanLock', () => {
  it('grava true/false no store e respeita cancelamento', async () => {
    mockGetCallState.mockResolvedValueOnce({ can_lock: true })
    await syncCanLock('c1', 'srv-1', () => false)
    expect(useCallLockAccessStore.getState().canLock).toBe(true)

    mockGetCallState.mockRejectedValueOnce(new Error('offline'))
    await syncCanLock('c1', 'srv-1', () => false)
    expect(useCallLockAccessStore.getState().canLock).toBe(false)

    mockGetCallState.mockResolvedValueOnce({ can_lock: true })
    await syncCanLock('c1', 'srv-1', () => true)
    expect(useCallLockAccessStore.getState().canLock).toBe(false)

    expect(startSyncCanLock(false, 'c1', 'srv-1')).toBeUndefined()
    expect(startSyncCanLock(true, null, 'srv-1')).toBeUndefined()
    mockGetCallState.mockResolvedValueOnce({ can_lock: true })
    const cancel = startSyncCanLock(true, 'c1', 'srv-1')
    expect(typeof cancel).toBe('function')
    cancel?.()
  })
})

describe('resolveCanLock', () => {
  it('nega quando não é chamada de canal ativa ou não tem callId', () => {
    expect(
      resolveCanLock({
        isActiveChannelCall: false,
        callId: 'c1',
        localKnown: true,
        localCanLock: true,
        storedCallId: 'c1',
        storedCanLock: true
      })
    ).toBe(false)
    expect(
      resolveCanLock({
        isActiveChannelCall: true,
        callId: null,
        localKnown: true,
        localCanLock: true,
        storedCallId: null,
        storedCanLock: true
      })
    ).toBe(false)
  })

  it('prefere o cálculo local quando o servidor da call está aberto', () => {
    expect(
      resolveCanLock({
        isActiveChannelCall: true,
        callId: 'c1',
        localKnown: true,
        localCanLock: false,
        storedCallId: 'c1',
        storedCanLock: true
      })
    ).toBe(false)
  })

  it('usa o valor remoto do mesmo callId quando o servidor não está aberto', () => {
    expect(
      resolveCanLock({
        isActiveChannelCall: true,
        callId: 'c1',
        localKnown: false,
        localCanLock: false,
        storedCallId: 'c1',
        storedCanLock: true
      })
    ).toBe(true)
    expect(
      resolveCanLock({
        isActiveChannelCall: true,
        callId: 'c2',
        localKnown: false,
        localCanLock: false,
        storedCallId: 'c1',
        storedCanLock: true
      })
    ).toBe(false)
  })
})

describe('callLockAccessStore', () => {
  it('guarda, invalida só o servidor certo e limpa', () => {
    const store = useCallLockAccessStore.getState()
    store.clear()
    store.set('c1', 'srv-1', true)
    const v0 = useCallLockAccessStore.getState().version
    store.invalidate('outro')
    expect(useCallLockAccessStore.getState().version).toBe(v0)
    store.invalidate('srv-1')
    expect(useCallLockAccessStore.getState().version).toBe(v0 + 1)
    store.clear()
    expect(useCallLockAccessStore.getState()).toMatchObject({
      callId: null,
      serverId: null,
      canLock: false
    })
  })
})
