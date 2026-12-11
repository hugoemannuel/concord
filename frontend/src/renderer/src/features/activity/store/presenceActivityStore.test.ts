import { beforeEach, describe, expect, it, vi } from 'vitest'

const sendEvent = vi.hoisted(() => vi.fn())
vi.mock('../../chat/store/chatStore', () => ({ useChatStore: { getState: () => ({ sendEvent }) } }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: () => false }))

import { usePresenceActivityStore } from './presenceActivityStore'
import { useActivityPrefsStore } from './activityPrefsStore'
import { DEFAULT_PREFS, itemKey } from '../lib/activityPrefs'

const game = { name: 'VALORANT', startedAt: 1000 }

beforeEach(() => {
  useActivityPrefsStore.setState({ ...DEFAULT_PREFS })
  usePresenceActivityStore.setState({ byUser: {}, detected: null })
  sendEvent.mockClear()
  vi.useFakeTimers()
  vi.setSystemTime(61_000)
})

describe('presenceActivityStore', () => {
  it('manda o jogo detectado e o registra na lista de vistos', () => {
    usePresenceActivityStore.getState().setDetected(game)
    expect(sendEvent).toHaveBeenLastCalledWith('activity:set', {
      name: 'VALORANT',
      kind: 'game',
      started_at: 1000
    })
    expect(useActivityPrefsStore.getState().items[itemKey('jogo', 'VALORANT')]).toBeDefined()
  })

  it('jogo escondido, pausa ou nada detectado mandam o limpar', () => {
    usePresenceActivityStore.getState().setDetected(game)
    useActivityPrefsStore.getState().setItem(itemKey('jogo', 'VALORANT'), { on: false })
    usePresenceActivityStore.getState().publishMine()
    expect(sendEvent).toHaveBeenLastCalledWith('activity:clear', {})

    useActivityPrefsStore.getState().setItem(itemKey('jogo', 'VALORANT'), { on: true })
    useActivityPrefsStore.getState().pause()
    usePresenceActivityStore.getState().publishMine()
    expect(sendEvent).toHaveBeenLastCalledWith('activity:clear', {})

    useActivityPrefsStore.getState().resume()
    usePresenceActivityStore.getState().setDetected(null)
    expect(sendEvent).toHaveBeenLastCalledWith('activity:clear', {})
  })

  it('sem o tempo, marca hide_time', () => {
    usePresenceActivityStore.getState().setDetected(game)
    useActivityPrefsStore.getState().setItem(itemKey('jogo', 'VALORANT'), { showTime: false })
    usePresenceActivityStore.getState().publishMine()
    expect(sendEvent).toHaveBeenLastCalledWith(
      'activity:set',
      expect.objectContaining({ hide_time: true })
    )
  })
})
