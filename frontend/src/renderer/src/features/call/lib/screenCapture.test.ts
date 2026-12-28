import { beforeEach, describe, expect, it, vi } from 'vitest'

const audio = vi.hoisted(() => ({ takeWindowAudio: vi.fn(async (): Promise<unknown> => null) }))
vi.mock('./windowAudio', () => audio)

import { discardCapture, joinWindowSound } from './screenCapture'

interface FakeTrack {
  kind: string
  stop: ReturnType<typeof vi.fn>
}
const track = (kind: string): FakeTrack => ({ kind, stop: vi.fn() })

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup() {
  const video = track('video')
  const system = track('audio')
  const tracks = [video, system]
  const stream = {
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter((t) => t.kind === 'audio'),
    addTrack: (added: FakeTrack) => tracks.push(added),
    removeTrack: (gone: FakeTrack) => tracks.splice(tracks.indexOf(gone), 1)
  } as unknown as MediaStream
  const sound = { track: track('audio'), detach: vi.fn(), stop: vi.fn() }
  return { video, system, stream, sound }
}

beforeEach(() => vi.clearAllMocks())

describe('joinWindowSound', () => {
  it('o som da janela substitui o do sistema, que para', async () => {
    const { stream, system, sound } = setup()
    audio.takeWindowAudio.mockResolvedValueOnce(sound)
    expect(await joinWindowSound(stream)).toBe(sound)
    expect(stream.getAudioTracks()).toEqual([sound.track])
    expect(system.stop).toHaveBeenCalledTimes(1)
  })

  it('sem som de janela, fica o da captura', async () => {
    const { stream, system } = setup()
    expect(await joinWindowSound(stream)).toBeNull()
    expect(stream.getAudioTracks()).toEqual([system])
    expect(system.stop).not.toHaveBeenCalled()
  })
})

describe('discardCapture', () => {
  it('para a imagem e o som, e o main esquece a fonte', () => {
    const ended = vi.fn()
    vi.stubGlobal('window', { api: { screenShare: { ended } } })
    const { stream, video, sound } = setup()
    discardCapture(stream, sound as never)
    expect(sound.stop).toHaveBeenCalledTimes(1)
    expect(video.stop).toHaveBeenCalledTimes(1)
    expect(ended).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
