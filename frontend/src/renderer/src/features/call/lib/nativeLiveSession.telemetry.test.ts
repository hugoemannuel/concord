import { beforeEach, describe, expect, it } from 'vitest'
import { takeEngineEvents } from './liveEngineLog'
import { flush, setup } from './nativeLiveSession.fakes'
import { takeScreenCodecChoice } from './screenCodecChoice'

// O que a sessão nativa conta à telemetria (docs/adr/0136).
describe('NativeLiveSession: telemetria do motor', () => {
  beforeEach(() => void takeEngineEvents())

  const refused = ['NVENC AV1 3840x2160@60 · nenhum quadro']

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
  async function live(resume = false) {
    const ctx = setup({ surface: 'window', resume })
    const started = ctx.session.start()
    await flush()
    ctx.bridge.emit({ event: 'published', codec: 'h265', audio: true, gpu: 'RTX 4070', refused })
    await started
    return ctx
  }

  it('a leitura diz que é o motor nativo e a placa que codifica', async () => {
    const { session } = await live()
    expect(session.statsInput()?.native).toEqual({ gpu: 'RTX 4070' })
  })

  // Regressão: 27 lives na placa foram anotadas como "proc.": antes do 1º quadro, o WebRTC diz que não é ela.
  it('com a placa codificando, o codec escolhido diz placa', async () => {
    const { bridge } = await live()
    const stats = [{ type: 'outbound-rtp', kind: 'video', powerEfficientEncoder: false }]
    bridge.emit({ event: 'stats', stats })
    expect(takeScreenCodecChoice()).toBe('nativo: h265 placa | som: janela')
  })

  it('codificador recusado vira evento uma vez, não a cada recomeço', async () => {
    await live()
    expect(takeEngineEvents().map((e) => e.detail)).toEqual(refused)
    await live(true)
    expect(takeEngineEvents()).toEqual([])
  })
})
