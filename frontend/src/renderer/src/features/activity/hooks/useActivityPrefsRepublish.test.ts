import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useActivityPrefsStore } from '../store/activityPrefsStore'
import { DEFAULT_PREFS } from '../lib/activityPrefs'
import { REPUBLISH_AGAIN_MS, watchActivityPrefs } from './useActivityPrefsRepublish'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(10_000)
  useActivityPrefsStore.setState({ ...DEFAULT_PREFS })
})
afterEach(() => vi.useRealTimers())

describe('watchActivityPrefs', () => {
  it('publica na hora e de novo depois do limite do servidor quando a escolha muda', () => {
    const publish = vi.fn()
    watchActivityPrefs(publish)
    useActivityPrefsStore.getState().setSteamOthers(false)
    expect(publish).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(REPUBLISH_AGAIN_MS)
    expect(publish).toHaveBeenCalledTimes(2)
  })

  it('publica quando a pausa termina', () => {
    const publish = vi.fn()
    watchActivityPrefs(publish)
    useActivityPrefsStore.getState().pause()
    publish.mockClear()
    vi.advanceTimersByTime(3_600_000 + 100)
    expect(publish).toHaveBeenCalled()
  })

  it('ver o mesmo item de novo não republica; desligar para tudo', () => {
    const publish = vi.fn()
    const off = watchActivityPrefs(publish)
    useActivityPrefsStore.getState().noteSeen('jogo', 'VALORANT')
    publish.mockClear()
    vi.setSystemTime(20_000)
    useActivityPrefsStore.getState().noteSeen('jogo', 'VALORANT')
    expect(publish).not.toHaveBeenCalled()
    off()
    useActivityPrefsStore.getState().setSteamOthers(false)
    vi.advanceTimersByTime(REPUBLISH_AGAIN_MS)
    expect(publish).not.toHaveBeenCalled()
  })
})
