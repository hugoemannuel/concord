import { afterEach, describe, expect, it, vi } from 'vitest'

interface RegisteredCtor {
  new (): {
    port: { onmessage: ((event: MessageEvent) => void) | null }
    process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
  }
}

async function loadProcessor(): Promise<RegisteredCtor> {
  vi.resetModules()
  let registered!: RegisteredCtor
  class FakeAudioWorkletProcessor {
    port = { onmessage: null as ((event: MessageEvent) => void) | null }
  }
  vi.stubGlobal('AudioWorkletProcessor', FakeAudioWorkletProcessor)
  vi.stubGlobal('registerProcessor', (_name: string, ctor: RegisteredCtor) => {
    registered = ctor
  })
  await import('./screenAudioWorklet')
  return registered
}

describe('screenAudioWorklet', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lê PCM da porta transferida direto ao worklet e para quando recebe stop', async () => {
    const Ctor = await loadProcessor()
    const processor = new Ctor()
    const sourcePort = {
      onmessage: null as ((event: MessageEvent) => void) | null,
      start: vi.fn(),
      close: vi.fn()
    }

    processor.port.onmessage?.({ data: 'port', ports: [sourcePort] } as unknown as MessageEvent)
    expect(sourcePort.start).toHaveBeenCalledTimes(1)

    const pcm = new Float32Array([0.25, -0.5, 0.75, -0.25]).buffer
    sourcePort.onmessage?.({ data: pcm } as unknown as MessageEvent)

    const left = new Float32Array(2)
    const right = new Float32Array(2)
    expect(processor.process([], [[left, right]])).toBe(true)
    expect(Array.from(left)).toEqual([0.25, 0.75])
    expect(Array.from(right)).toEqual([-0.5, -0.25])

    // Também aceita ArrayBuffer direto na porta de controle e ignora outros dados.
    processor.port.onmessage?.({ data: new Float32Array([0.5, -0.1]).buffer } as unknown as MessageEvent)
    processor.port.onmessage?.({ data: 'noop' } as unknown as MessageEvent)
    const l2 = new Float32Array(1)
    expect(processor.process([], [[l2]])).toBe(true)
    expect(l2[0]).toBeCloseTo(0.5)

    // Novo port fecha o anterior e 'stop' encerra o processador.
    const nextPort = { onmessage: null, start: vi.fn(), close: vi.fn() }
    processor.port.onmessage?.({ data: 'port', ports: [nextPort] } as unknown as MessageEvent)
    expect(sourcePort.close).toHaveBeenCalledTimes(1)

    processor.port.onmessage?.({ data: 'stop' } as unknown as MessageEvent)
    expect(nextPort.close).toHaveBeenCalledTimes(1)
    expect(processor.process([], [[left, right]])).toBe(false)
  })
})
