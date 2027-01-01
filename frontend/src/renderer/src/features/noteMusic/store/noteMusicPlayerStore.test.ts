import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  ends: [] as ((failed: boolean) => void)[],
  stops: [] as ReturnType<typeof vi.fn>[],
  error: vi.fn()
}))
vi.mock('../lib/clipOutput', () => ({
  playSource: (_source: unknown, onEnd: (failed: boolean) => void) => {
    h.ends.push(onEnd)
    const stop = vi.fn(() => onEnd(false))
    h.stops.push(stop)
    return stop
  }
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: h.error } }))

import { claimSoloAudio } from '../../../shared/lib/soloAudio'
import { useNoteMusicPlayer } from './noteMusicPlayerStore'

const source = { src: '/x', startMs: 0, lengthMs: 1_000 }
const player = (): ReturnType<typeof useNoteMusicPlayer.getState> => useNoteMusicPlayer.getState()

describe('música da nota', () => {
  beforeEach(() => {
    const { playing, stop } = player()
    if (playing) stop(playing)
    h.ends.length = 0
    h.stops.length = 0
    h.error.mockClear()
  })

  it('o mesmo clique toca e para', () => {
    player().toggle('a', source)
    expect(player().playing).toBe('a')
    player().toggle('a', source)
    expect(player().playing).toBeNull()
    expect(h.stops[0]).toHaveBeenCalledTimes(1)
    expect(h.error).not.toHaveBeenCalled()
  })

  it('uma por vez: a segunda para a primeira', () => {
    player().toggle('a', source)
    player().toggle('b', source)
    expect(h.stops[0]).toHaveBeenCalledTimes(1)
    expect(player().playing).toBe('b')
  })

  it('fechar o perfil para só a música dele', () => {
    player().toggle('a', source)
    player().stop('b')
    expect(player().playing).toBe('a')
    player().stop('a')
    expect(player().playing).toBeNull()
  })

  it('um áudio do chat que começa também para a música', () => {
    player().toggle('a', source)
    claimSoloAudio(() => {})
    expect(player().playing).toBeNull()
  })

  it('acabou sozinha ou não deu para tocar', () => {
    player().toggle('a', source)
    h.ends[0](false)
    expect(player().playing).toBeNull()
    player().toggle('a', source)
    h.ends[1](true)
    expect(player().playing).toBeNull()
    expect(h.error).toHaveBeenCalledExactlyOnceWith('Não deu para tocar a música.')
  })
})
