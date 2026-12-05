import { createClipPlayer, type ClipHandle } from './soundboardPlayer'

function fakeHandle() {
  let listener: ((status: { didJustFinish?: boolean }) => void) | null = null
  const handle = {
    volume: 1,
    play: jest.fn(),
    remove: jest.fn(),
    addListener: jest.fn((_: string, fn: (status: { didJustFinish?: boolean }) => void) => {
      listener = fn
      return { remove: jest.fn() }
    })
  }
  return { handle: handle as unknown as ClipHandle & typeof handle, finish: () => listener?.({ didJustFinish: true }) }
}

describe('createClipPlayer', () => {
  it('volume novo vale para o que já está tocando', () => {
    const a = fakeHandle()
    const player = createClipPlayer(() => a.handle)
    player.play('u1', 0.8)
    player.setVolume(0.2)
    expect(a.handle.volume).toBe(0.2)
  })

  it('som que nunca termina (falhou ao carregar) é descartado pelo tempo limite', () => {
    jest.useFakeTimers()
    const a = fakeHandle()
    const player = createClipPlayer(() => a.handle)
    const onEnded = jest.fn()
    player.play('u1', 1, onEnded, 3000)
    jest.advanceTimersByTime(2999)
    expect(a.handle.remove).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(a.handle.remove).toHaveBeenCalledTimes(1)
    expect(onEnded).toHaveBeenCalledTimes(1)
    jest.useRealTimers()
  })

  it('toca no volume pedido e descarta ao terminar', () => {
    const { handle, finish } = fakeHandle()
    const player = createClipPlayer(() => handle)
    const onEnded = jest.fn()
    player.play('https://x/som', 0.5, onEnded)
    expect(handle.volume).toBe(0.5)
    expect(handle.play).toHaveBeenCalled()
    finish()
    expect(handle.remove).toHaveBeenCalled()
    expect(onEnded).toHaveBeenCalledTimes(1)
  })

  it('stopAll para tudo o que está tocando', () => {
    const a = fakeHandle()
    const b = fakeHandle()
    const handles = [a.handle, b.handle]
    const player = createClipPlayer(() => handles.shift()!)
    player.play('u1', 1)
    player.play('u2', 1)
    player.stopAll()
    expect(a.handle.remove).toHaveBeenCalled()
    expect(b.handle.remove).toHaveBeenCalled()
    a.finish()
    expect(a.handle.remove).toHaveBeenCalledTimes(1)
  })

  it('nunca lança se o áudio falhar', () => {
    const player = createClipPlayer(() => {
      throw new Error('sem áudio')
    })
    const onEnded = jest.fn()
    expect(() => player.play('u', 1, onEnded)).not.toThrow()
    expect(onEnded).toHaveBeenCalled()
  })
})
