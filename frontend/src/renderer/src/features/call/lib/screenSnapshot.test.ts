import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { captureScreenPreview } from './screenSnapshot'

const unhandled = vi.fn()

function fakeVideo(play: () => Promise<void>): { pause: ReturnType<typeof vi.fn>; srcObject: unknown } {
  return Object.assign(new EventTarget(), { play, pause: vi.fn(), srcObject: null as unknown, muted: false, playsInline: false })
}

const stream = { getVideoTracks: () => [{ readyState: 'live' }] } as unknown as MediaStream

beforeEach(() => {
  vi.useFakeTimers()
  process.on('unhandledRejection', unhandled)
  vi.stubGlobal('MediaStream', class {})
})
afterEach(() => {
  vi.useRealTimers()
  process.off('unhandledRejection', unhandled)
  vi.unstubAllGlobals()
  unhandled.mockReset()
})

describe('captureScreenPreview', () => {
  // Regressão ("no_frame" em produção): com a tela parada ou a janela minimizada não chega quadro e o play() nunca
  // responde. A prévia ficava presa para sempre, segurando a captura, e o prazo virava erro sem dono.
  it('sem nenhum quadro, desiste no prazo e solta o vídeo', async () => {
    const video = fakeVideo(() => new Promise(() => {}))
    vi.stubGlobal('document', { createElement: () => video })
    let result: string | null | undefined
    void captureScreenPreview(stream).then((r) => (result = r))
    await vi.advanceTimersByTimeAsync(3000)
    expect(result).toBeNull()
    expect(video.pause).toHaveBeenCalled()
    expect(video.srcObject).toBeNull()
    vi.useRealTimers()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(unhandled).not.toHaveBeenCalled()
  })
})
