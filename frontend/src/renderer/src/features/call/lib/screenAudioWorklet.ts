// AudioWorklet: toca o PCM que o helper nativo manda (som da janela
// compartilhada). Roda na thread de áudio, separado do resto do app.
import { PcmRing } from './pcmRing'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void

const SAMPLE_RATE = 48_000

class ConcordPcmProcessor extends AudioWorkletProcessor {
  // 1 s de buffer; mais de 150 ms de atraso é descartado
  private ring = new PcmRing(SAMPLE_RATE, Math.round(SAMPLE_RATE * 0.15))
  private sourcePort: MessagePort | null = null
  private alive = true

  constructor() {
    super()
    this.port.onmessage = (event: MessageEvent) => this.handleMessage(event)
  }

  private handleMessage(event: MessageEvent): void {
    if (event.data === 'stop') {
      this.stop()
      return
    }
    if (event.ports?.[0]) {
      this.attachSource(event.ports[0])
      return
    }
    this.pushChunk(event.data)
  }

  private stop(): void {
    this.sourcePort?.close()
    this.sourcePort = null
    this.alive = false
  }

  private pushChunk(data: unknown): void {
    if (data instanceof ArrayBuffer) this.ring.push(new Float32Array(data))
  }

  private attachSource(source: MessagePort): void {
    this.sourcePort?.close()
    this.sourcePort = source
    source.onmessage = (event: MessageEvent) => this.pushChunk(event.data)
    source.start()
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    if (!this.alive) return false
    const [left, right] = outputs[0]
    this.ring.pull(left, right ?? new Float32Array(left.length))
    return true
  }
}

registerProcessor('concord-pcm', ConcordPcmProcessor)
