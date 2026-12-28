import { CLIP_LOAD_MS, MAX_PROFILE_CLIP_MS, playProfileClip, type ProfileClipHandle } from './profileClipPlayer'

let emit: (status: { isLoaded?: boolean; didJustFinish?: boolean }) => void
const player = {
  volume: 1,
  play: jest.fn(),
  remove: jest.fn(),
  addListener: (_: string, fn: typeof emit) => {
    emit = fn
    return { remove: jest.fn() }
  }
}
const make = () => player as unknown as ProfileClipHandle

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})
afterEach(() => jest.useRealTimers())

describe('playProfileClip', () => {
  it('começou a tocar: true, no volume pedido, e solta o player no fim', async () => {
    const done = playProfileClip('https://s/som', 0.5, make)
    emit({ isLoaded: true })
    await expect(done).resolves.toBe(true)
    expect(player.volume).toBe(0.5)
    expect(player.remove).not.toHaveBeenCalled()
    emit({ isLoaded: true, didJustFinish: true })
    expect(player.remove).toHaveBeenCalledTimes(1)
  })

  it('arquivo maior do que o permitido é cortado', () => {
    void playProfileClip('https://s/som', 1, make)
    emit({ isLoaded: true })
    jest.advanceTimersByTime(MAX_PROFILE_CLIP_MS)
    expect(player.remove).toHaveBeenCalledTimes(1)
  })

  it('não carregou a tempo ou nem abriu: false', async () => {
    const slow = playProfileClip('https://s/som', 1, make)
    jest.advanceTimersByTime(CLIP_LOAD_MS)
    await expect(slow).resolves.toBe(false)
    expect(player.remove).toHaveBeenCalledTimes(1)
    const broken = (): ProfileClipHandle => {
      throw new Error('sem áudio')
    }
    await expect(playProfileClip('https://s/som', 1, broken)).resolves.toBe(false)
  })
})
