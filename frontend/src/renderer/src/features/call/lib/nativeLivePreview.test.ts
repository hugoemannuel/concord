import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NativeLivePreview,
  nativePreviewSnapshot,
  showNativePreview,
  SNAPSHOT_TIMEOUT_MS
} from './nativeLivePreview'

interface FakeCanvas {
  width: number
  height: number
  drawn: number
}

const canvases: FakeCanvas[] = []
const track = { stop: vi.fn() }

function fakeCanvas(): FakeCanvas {
  const canvas = {
    width: 300,
    height: 150,
    drawn: 0,
    captureStream: () => ({ getTracks: () => [track] }),
    getContext: () => ({ drawImage: () => canvas.drawn++ }),
    toDataURL: () => `data:image/jpeg;base64,FOTO${canvas.width}x${canvas.height}`
  }
  canvases.push(canvas)
  return canvas
}

const tile = {} as Element
const bitmap = { width: 640, height: 360, close: vi.fn() }
const image = { event: 'preview' as const, jpeg: btoa('jpeg'), width: 640, height: 360 }
const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

describe('NativeLivePreview', () => {
  beforeEach(() => {
    canvases.length = 0
    vi.stubGlobal('document', { createElement: fakeCanvas })
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap)
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('pinta as imagens no canvas, no tamanho delas', async () => {
    const preview = new NativeLivePreview(vi.fn())
    preview.push(image)
    await flush()
    expect(canvases[0]).toMatchObject({ width: 640, height: 360, drawn: 1 })
    expect(bitmap.close).toHaveBeenCalled()
  })

  it('imagens mais rápidas que a pintura: só a última espera; uma quebrada não para o resto', async () => {
    const preview = new NativeLivePreview(vi.fn())
    vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('jpeg quebrado'))
    preview.push(image)
    preview.push(image)
    preview.push(image)
    await flush()
    expect(createImageBitmap).toHaveBeenCalledTimes(2)
    expect(canvases[0].drawn).toBe(1)
  })

  it('só pede imagens enquanto alguém olha', () => {
    const demand = vi.fn()
    const preview = new NativeLivePreview(demand)
    expect(demand).not.toHaveBeenCalled()
    const first = showNativePreview(tile, preview.stream)
    const second = showNativePreview(tile, preview.stream)
    expect(demand.mock.calls).toEqual([[true]])
    first?.()
    first?.()
    expect(demand).toHaveBeenCalledTimes(1)
    preview.renew()
    expect(demand).toHaveBeenCalledTimes(2)
    second?.()
    expect(demand).toHaveBeenLastCalledWith(false)
    preview.renew()
    expect(demand).toHaveBeenCalledTimes(3)
  })

  it('tile fora da área visível: para de pedir, e volta quando ele aparece', () => {
    let seen: (entries: { isIntersecting: boolean }[]) => void = () => {}
    const disconnect = vi.fn()
    class Observer {
      observe = vi.fn()
      disconnect = disconnect
      constructor(cb: typeof seen) {
        seen = cb
      }
    }
    vi.stubGlobal('IntersectionObserver', Observer)
    const demand = vi.fn()
    const hide = showNativePreview(tile, new NativeLivePreview(demand).stream)
    seen([{ isIntersecting: true }])
    seen([{ isIntersecting: false }])
    seen([])
    seen([{ isIntersecting: true }])
    expect(demand.mock.calls).toEqual([[true], [false], [true]])
    hide?.()
    expect(demand).toHaveBeenLastCalledWith(false)
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('foto com o tile fora de vista: liga a prévia, usa a próxima imagem e desliga', async () => {
    const demand = vi.fn()
    const preview = new NativeLivePreview(demand)
    const photo = nativePreviewSnapshot(preview.stream)
    expect(demand).toHaveBeenLastCalledWith(true)
    preview.push(image)
    expect(await photo).toBe('FOTO384x216')
    expect(demand).toHaveBeenLastCalledWith(false)
  })

  it('janela parada: sem imagem nova, a foto é a última que o canvas tem', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const preview = new NativeLivePreview(vi.fn())
    preview.push(image)
    await flush()
    const photo = preview.snapshot()
    await vi.advanceTimersByTimeAsync(SNAPSHOT_TIMEOUT_MS)
    expect(await photo).toBe('FOTO384x216')
  })

  it('foto sem imagem a tempo: null', async () => {
    vi.useFakeTimers()
    const preview = new NativeLivePreview(vi.fn())
    const photo = preview.snapshot()
    await vi.advanceTimersByTimeAsync(SNAPSHOT_TIMEOUT_MS)
    expect(await photo).toBeNull()
  })

  it('stream comum: não é com ela', () => {
    const stream = {} as MediaStream
    expect(showNativePreview(tile, stream)).toBeUndefined()
    expect(nativePreviewSnapshot(stream)).toBeUndefined()
  })
})
