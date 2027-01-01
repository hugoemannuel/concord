import { LOAD_MS, playSource, type ClipHandle } from './clipOutput'

type Watch = Parameters<ClipHandle['addListener']>[1]

function fakePlayer() {
  let watch: Watch = () => {}
  const unsubscribe = jest.fn()
  const handle: ClipHandle & Record<'play' | 'seekTo' | 'remove', jest.Mock> = {
    volume: 1,
    play: jest.fn(),
    seekTo: jest.fn(),
    remove: jest.fn(),
    addListener: (_event, fn) => {
      watch = fn
      return { remove: unsubscribe }
    }
  }
  return { handle, unsubscribe, emit: (status: Parameters<Watch>[0]) => watch(status) }
}

describe('playSource', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())
  const source = { src: 'file:///a.mp3', startMs: 5_000, lengthMs: 10_000 }

  it('toca do começo do trecho até o fim dele e solta o tocador', () => {
    const { handle, unsubscribe, emit } = fakePlayer()
    const onEnd = jest.fn()
    playSource(source, onEnd, () => handle)
    expect(handle.play).not.toHaveBeenCalled()
    emit({ isLoaded: true, currentTime: 0 })
    expect(handle.seekTo).toHaveBeenCalledWith(5)
    expect(handle.play).toHaveBeenCalledTimes(1)
    emit({ isLoaded: true, currentTime: 14.9 })
    expect(onEnd).not.toHaveBeenCalled()
    emit({ isLoaded: true, currentTime: 15 })
    emit({ didJustFinish: true })
    expect(onEnd.mock.calls).toEqual([[false]])
    expect(handle.remove).toHaveBeenCalledTimes(1)
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('parar no meio não é falha', () => {
    const { handle } = fakePlayer()
    const onEnd = jest.fn()
    playSource({ ...source, startMs: 0 }, onEnd, () => handle)()
    expect(onEnd.mock.calls).toEqual([[false]])
  })

  it('erro, demora para carregar ou tocador que não abre: falhou', () => {
    const ends = [jest.fn(), jest.fn(), jest.fn()]
    const broken = fakePlayer()
    playSource(source, ends[0], () => broken.handle)
    broken.emit({ error: { message: '404' } })
    playSource(source, ends[1], () => fakePlayer().handle)
    jest.advanceTimersByTime(LOAD_MS)
    playSource(source, ends[2], () => {
      throw new Error('sem áudio')
    })
    for (const end of ends) expect(end.mock.calls).toEqual([[true]])
  })
})
