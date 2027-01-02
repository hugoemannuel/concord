import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const route = { setVolume: vi.fn(), stop: vi.fn() }
vi.mock('../../call/lib/voiceOutput', () => ({ routeElementToOutput: vi.fn(() => route) }))

import { playSource } from './clipOutput'

/** <audio> de mentira: o teste dispara os eventos. */
class FakeAudio {
  static last: FakeAudio
  static result: () => Promise<void> = () => Promise.resolve()
  src = ''
  crossOrigin: string | null = null
  currentTime = 0
  pause = vi.fn()
  private handlers: Record<string, () => void> = {}
  constructor() {
    FakeAudio.last = this
  }
  addEventListener(type: string, fn: () => void): void {
    this.handlers[type] = fn
  }
  fire(type: string): void {
    this.handlers[type]?.()
  }
  play(): Promise<void> {
    return FakeAudio.result()
  }
}

const source = { src: '/api/note-music/x', startMs: 5_000, lengthMs: 10_000 }

describe('playSource', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('Audio', FakeAudio)
    FakeAudio.result = () => Promise.resolve()
    route.stop.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('começa no trecho e para no fim dele, contando do ponto em que está', () => {
    const onEnd = vi.fn()
    playSource(source, onEnd)
    const el = FakeAudio.last
    expect([el.src, el.crossOrigin, el.currentTime]).toEqual([source.src, 'anonymous', 5])
    // Demorou para carregar no meio: só conta o que falta tocar.
    el.fire('playing')
    vi.advanceTimersByTime(3_000)
    el.currentTime = 8
    el.fire('playing')
    vi.advanceTimersByTime(6_999)
    expect(onEnd).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(false)
    expect(el.pause).toHaveBeenCalled()
    expect(route.stop).toHaveBeenCalledTimes(1)
  })

  it('parar ou chegar ao fim do arquivo avisa uma vez só', () => {
    const onEnd = vi.fn()
    const stop = playSource({ ...source, startMs: 0 }, onEnd)
    FakeAudio.last.fire('ended')
    stop()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('arquivo apagado ou play recusado: falhou', async () => {
    const onEnd = vi.fn()
    playSource(source, onEnd)
    FakeAudio.last.fire('error')
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(true)

    const refused = vi.fn()
    FakeAudio.result = () => Promise.reject(new Error('autoplay'))
    playSource(source, refused)
    await vi.advanceTimersByTimeAsync(0)
    expect(refused).toHaveBeenCalledExactlyOnceWith(true)
  })
})
