import { afterEach, describe, expect, it, vi } from 'vitest'
import { notifyScreenShareEnded, releaseMediaStream, stopStreamTracks } from './screenCleanup'

function fakeStream(): { stream: MediaStream; tracks: Array<{ stop: ReturnType<typeof vi.fn> }> } {
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }]
  return {
    tracks,
    stream: { getTracks: () => tracks } as unknown as MediaStream
  }
}

describe('screenCleanup', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('stopStreamTracks para todas as tracks e ignora null/undefined', () => {
    stopStreamTracks(null)
    stopStreamTracks(undefined)
    const { stream, tracks } = fakeStream()
    stopStreamTracks(stream)
    expect(tracks[0].stop).toHaveBeenCalledTimes(1)
    expect(tracks[1].stop).toHaveBeenCalledTimes(1)
  })

  it('releaseMediaStream sem media para as tracks na hora', () => {
    const { stream, tracks } = fakeStream()
    const customStop = vi.fn()
    releaseMediaStream(null, stream, customStop)
    expect(customStop).toHaveBeenCalledTimes(1)
    expect(tracks[0].stop).not.toHaveBeenCalled()

    releaseMediaStream(null, stream)
    expect(tracks[0].stop).toHaveBeenCalledTimes(1)
  })

  it('releaseMediaStream com media despublica antes de parar (mesmo se rejeitar)', async () => {
    const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
    const { stream, tracks } = fakeStream()
    const media = { unpublish: vi.fn(async () => {}) }
    releaseMediaStream(media, stream)
    expect(tracks[0].stop).not.toHaveBeenCalled()
    await flush()
    expect(media.unpublish).toHaveBeenCalledWith(stream)
    expect(tracks[0].stop).toHaveBeenCalledTimes(1)

    const failing = { unpublish: vi.fn(async () => Promise.reject(new Error('gone'))) }
    const second = fakeStream()
    releaseMediaStream(failing, second.stream)
    await flush()
    expect(second.tracks[0].stop).toHaveBeenCalledTimes(1)
  })

  it('notifyScreenShareEnded avisa o main quando a bridge existe', () => {
    notifyScreenShareEnded()
    const ended = vi.fn()
    vi.stubGlobal('window', { api: { screenShare: { ended } } })
    notifyScreenShareEnded()
    expect(ended).toHaveBeenCalledTimes(1)
  })
})
