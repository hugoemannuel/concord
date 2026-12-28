import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./screenAudioWorklet.ts?worker&url', () => ({ default: 'blob:worklet' }))

async function setupWindowAudio(
  options: { addModuleFails?: boolean; workletNodeFails?: boolean } = {}
) {
  vi.resetModules()
  const listeners = new Map<string, Array<(event: unknown) => void>>()
  const stopApi = vi.fn()
  const fakeWin = {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), fn])
    },
    api: { platform: 'win32', screenAudio: { stop: stopApi } }
  }
  const track = { contentHint: '', stop: vi.fn() }
  const ctx = {
    audioWorklet: {
      addModule: options.addModuleFails
        ? vi.fn(async () => Promise.reject(new Error('worklet fail')))
        : vi.fn(async () => {})
    },
    createMediaStreamDestination: () => ({ stream: { getAudioTracks: () => [track] } }),
    close: vi.fn(async () => {})
  }
  const node = {
    port: { postMessage: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn()
  }
  vi.stubGlobal('window', fakeWin)
  vi.stubGlobal('AudioContext', function () {
    return ctx
  })
  vi.stubGlobal('AudioWorkletNode', function () {
    if (options.workletNodeFails) throw new Error('node fail')
    return node
  })

  const mod = await import('./windowAudio')
  const emitPort = (port: { close: ReturnType<typeof vi.fn> }): void => {
    for (const fn of listeners.get('message') ?? []) {
      fn({ source: fakeWin, data: 'concord:screen-audio-port', ports: [port] })
    }
  }
  return { mod, stopApi, track, ctx, node, emitPort }
}

describe('windowAudio', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('retorna null quando não há janela ou porta disponível', async () => {
    const { mod } = await setupWindowAudio()
    mod.resetWindowAudio()
    expect(await mod.takeWindowAudio()).toBeNull()
  })

  it('transfere a MessagePort direto para o AudioWorklet e envia stop ao encerrar', async () => {
    const { mod, stopApi, track, ctx, node, emitPort } = await setupWindowAudio()
    const port = { close: vi.fn() }
    mod.notePickedSource('window:123:0')
    emitPort(port)

    const audio = await mod.takeWindowAudio()
    expect(audio).not.toBeNull()
    expect(node.port.postMessage).toHaveBeenCalledWith('port', [port])
    expect(track.contentHint).toBe('music')

    audio!.stop()
    expect(node.port.postMessage).toHaveBeenCalledWith('stop')
    expect(node.disconnect).toHaveBeenCalledTimes(1)
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(ctx.close).toHaveBeenCalledTimes(1)
    expect(stopApi).toHaveBeenCalledTimes(1)
  })

  // Trocar de janela: o helper já captura o som da nova, e pará-lo calaria a live.
  it('soltar só a faixa não para o helper', async () => {
    const { mod, stopApi, track, ctx, node, emitPort } = await setupWindowAudio()
    mod.notePickedSource('window:123:0')
    emitPort({ close: vi.fn() })
    const audio = await mod.takeWindowAudio()
    audio!.detach()
    expect(node.port.postMessage).toHaveBeenCalledWith('stop')
    expect(track.stop).toHaveBeenCalledTimes(1)
    expect(ctx.close).toHaveBeenCalledTimes(1)
    expect(stopApi).not.toHaveBeenCalled()
  })

  it('fecha porta e helper se addModule falhar', async () => {
    const { mod, stopApi, ctx, emitPort } = await setupWindowAudio({ addModuleFails: true })
    const port = { close: vi.fn() }
    mod.notePickedSource('window:123:0')
    emitPort(port)

    expect(await mod.takeWindowAudio()).toBeNull()
    expect(port.close).toHaveBeenCalledTimes(1)
    expect(ctx.close).toHaveBeenCalledTimes(1)
    expect(stopApi).toHaveBeenCalledTimes(1)
  })

  it('fecha porta, contexto e helper se AudioWorkletNode falhar após addModule', async () => {
    const { mod, stopApi, ctx, emitPort } = await setupWindowAudio({ workletNodeFails: true })
    const port = { close: vi.fn() }
    mod.notePickedSource('window:123:0')
    emitPort(port)

    expect(await mod.takeWindowAudio()).toBeNull()
    expect(port.close).toHaveBeenCalledTimes(1)
    expect(ctx.close).toHaveBeenCalledTimes(1)
    expect(stopApi).toHaveBeenCalledTimes(1)
  })
})
