// Espectador: assina a live como o app e mede o que chega na tela. O código de
// barras de cada quadro diz qual quadro da fonte é (fluidez real) e a que hora
// ele foi desenhado (latência ponta a ponta, mesmo relógio, mesmo PC).
import { Room, RoomEvent, Track, VideoQuality, type RemoteTrack } from 'livekit-client'
import type { Cenario } from './cenario'

const COLUNAS = 34
const LINHAS = 5
const LADO = 4

interface Amostra {
  quadro: number
  latenciaMs: number
  mostrado: number
}

/**
 * Os códigos de barras dos quadros mostrados, lado a lado num canvas. Só é lido
 * no fim: ler pixels a cada quadro trava a placa e derruba o próprio espectador.
 */
class Atlas {
  private readonly ctx = document.createElement('canvas').getContext('2d')!
  private readonly porColuna = 400

  constructor() {
    this.ctx.canvas.width = COLUNAS * LADO * 4
    this.ctx.canvas.height = LINHAS * LADO * this.porColuna
  }

  private lugar(i: number): [number, number] {
    return [Math.floor(i / this.porColuna) * COLUNAS * LADO, (i % this.porColuna) * LINHAS * LADO]
  }

  guardar(video: HTMLVideoElement, i: number): void {
    const bloco = video.videoHeight / 90
    const [x, y] = this.lugar(i)
    this.ctx.drawImage(video, 0, 0, bloco * COLUNAS, bloco * LINHAS, x, y, COLUNAS * LADO, LINHAS * LADO)
  }

  ler(i: number): { quadro: number; relogio: number } | null {
    const { data } = this.ctx.getImageData(...this.lugar(i), COLUNAS * LADO, LINHAS * LADO)
    const linha = (y: number): number => {
      let valor = 0
      for (let bit = 0; bit < 32; bit++) {
        const px = ((y * LADO + LADO / 2) * COLUNAS * LADO + (bit + 1) * LADO + LADO / 2) * 4
        valor = (valor * 2 + (data[px] > 127 ? 1 : 0)) >>> 0
      }
      return valor
    }
    const quadro = linha(1)
    // A terceira linha é o contador invertido: não bateu, o quadro não presta.
    return linha(3) === ~quadro >>> 0 ? { quadro, relogio: linha(2) } : null
  }
}

/** Em VP9 e AV1 nada marca onde um quadro começa: vai com o cabeçalho de quadro do IVF (vmaf.mjs põe o do arquivo). */
function comCabecalho(dados: Uint8Array<ArrayBuffer>, numero: number): Uint8Array<ArrayBuffer> {
  const pacote = new Uint8Array(12 + dados.length)
  const vista = new DataView(pacote.buffer)
  vista.setUint32(0, dados.length, true)
  vista.setUint32(4, numero, true)
  pacote.set(dados, 12)
  return pacote
}

/** Copia o fluxo codificado que chegou (para o VMAF), sem mudar o que é decodificado, a não ser para descartar. */
function gravarCodificado(ativo: () => boolean, descartar = false): void {
  const Original = window.RTCPeerConnection
  window.RTCPeerConnection = class extends Original {
    constructor(config?: RTCConfiguration) {
      super({ ...config, encodedInsertableStreams: true } as RTCConfiguration)
      this.addEventListener('track', (evento) => {
        const receptor = evento.receiver as RTCRtpReceiver & {
          createEncodedStreams(): { readable: ReadableStream; writable: WritableStream }
        }
        const { readable, writable } = receptor.createEncodedStreams()
        const video = evento.track.kind === 'video'
        let comecou = false
        let numero = 0
        const copia = new TransformStream({
          transform(quadro, controle) {
            if (video && ativo()) {
              comecou ||= quadro.type === 'key'
              const dados = new Uint8Array(quadro.data).slice()
              const ivf = /VP9|AV1/.test(quadro.getMetadata().mimeType ?? '')
              if (comecou) window.bancada.quadros(ivf ? comCabecalho(dados, numero++) : dados)
            }
            if (!descartar) controle.enqueue(quadro)
          }
        })
        void readable.pipeThrough(copia).pipeTo(writable)
      })
    }
    // O SDK reconfigura a conexão sem a opção, e o WebRTC recusa a mudança.
    setConfiguration(config?: RTCConfiguration): void {
      super.setConfiguration({ ...config, encodedInsertableStreams: true } as RTCConfiguration)
    }
  }
}

/** A hora (ms) em que o WebRTC manda mostrar cada quadro, sem depender do monitor deste PC. */
async function agendar(faixa: MediaStreamTrack, ativo: () => boolean, horas: number[]): Promise<void> {
  const leitor = new MediaStreamTrackProcessor({ track: faixa.clone() }).readable.getReader()
  for (;;) {
    const { value: quadro } = await leitor.read()
    if (!quadro) return
    if (ativo()) horas.push(quadro.timestamp / 1000)
    quadro.close()
  }
}

/** Quantos quadros novos por segundo um monitor comum, de 60 Hz, mostraria. */
function emMonitorDe60(horas: number[]): number {
  const atualizacoes = new Set(horas.map((h) => Math.floor((h * 60) / 1000)))
  return (atualizacoes.size * 1000) / (horas.at(-1)! - horas[0] || 1)
}

/** O desvio padrão (ms) do espaço entre dois quadros. */
function tremor(horas: number[]): number {
  const espacos = horas.slice(1).map((h, i) => h - horas[i])
  const m = media(espacos)
  return Math.sqrt(media(espacos.map((e) => (e - m) ** 2)))
}

const media = (v: number[]): number => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)
const percentil = (v: number[], p: number): number =>
  [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] ?? 0

export async function assistir(c: Cenario): Promise<void> {
  let gravando = c.dump !== null
  if (gravando || c.descartar) gravarCodificado(() => gravando, c.descartar)
  const sala = new Room({ adaptiveStream: false, dynacast: true })
  const inicio = performance.now()
  let medindo = false
  const atlas = new Atlas()
  const horas: number[] = []
  const agendadas: number[] = []
  const mostrados = { primeiro: 0, ultimo: 0 }
  sala.on(RoomEvent.TrackSubscribed, (faixa: RemoteTrack, publicacao) => {
    if (faixa.source === Track.Source.ScreenShareAudio) return ouvir(faixa)
    if (faixa.source !== Track.Source.ScreenShare) return
    if (c.baixa) publicacao.setVideoQuality(VideoQuality.LOW)
    const assinou = performance.now()
    const video = document.querySelector('video')!
    faixa.attach(video)
    void agendar(faixa.mediaStreamTrack, () => medindo, agendadas)
    let primeiro = 0
    const aCadaQuadro = (_agora: number, meta: VideoFrameCallbackMetadata): void => {
      video.requestVideoFrameCallback(aCadaQuadro)
      primeiro ||= performance.now()
      if (!medindo) return
      // Quantos quadros o navegador pôs na tela, mesmo os que esta leitura perdeu.
      mostrados.primeiro ||= meta.presentedFrames
      mostrados.ultimo = meta.presentedFrames
      atlas.guardar(video, horas.length)
      horas.push(meta.expectedDisplayTime)
    }
    const amostras = (): Amostra[] =>
      horas.map((mostrado, i) => {
        const barras = atlas.ler(i)
        if (!barras) return { quadro: -1, latenciaMs: 0, mostrado }
        const hora = Math.round((performance.timeOrigin + mostrado) * 10) >>> 0
        return { quadro: barras.quadro, latenciaMs: ((hora - barras.relogio) | 0) / 10, mostrado }
      })
    video.requestVideoFrameCallback(aCadaQuadro)
    void medir(c, faixa, () => ({ primeiroQuadroMs: primeiro - assinou, entrarMs: assinou - inicio, mostradosFps: (mostrados.ultimo - mostrados.primeiro) / c.medir, fluidez: emMonitorDe60(agendadas), tremor: tremor(agendadas) }), amostras, (v) => (medindo = v)).then(() => (gravando = false))
  })
  await sala.connect(c.url, c.token)
}

let medidor: AnalyserNode | null = null

/** Toca mudo e mede à parte (o WebRTC mede depois do volume: daria zero). */
function ouvir(faixa: RemoteTrack): void {
  faixa.attach().volume = 0
  const contexto = new AudioContext()
  medidor = contexto.createAnalyser()
  contexto.createMediaStreamSource(new MediaStream([faixa.mediaStreamTrack])).connect(medidor)
}

/** O pico (0 a 1) do som da live agora. */
function picoDoSom(): number | null {
  if (!medidor) return null
  const onda = new Float32Array(medidor.fftSize)
  medidor.getFloatTimeDomainData(onda)
  return Math.max(...onda.map(Math.abs))
}

async function medir(
  c: Cenario,
  faixa: RemoteTrack,
  entrada: () => Record<string, number>,
  lerAmostras: () => Amostra[],
  ligar: (v: boolean) => void
): Promise<void> {
  const ler = async (): Promise<Record<string, any>> => {
    const linhas = [...((await faixa.getRTCStatsReport()) ?? new Map()).values()]
    const r = linhas.find((s) => s.type === 'inbound-rtp') ?? {}
    return { ...r, mime: linhas.find((s) => s.id === r.codecId)?.mimeType }
  }
  const esperar = (s: number): Promise<void> => new Promise((ok) => setTimeout(ok, s * 1000))
  await esperar(c.aquecer)
  const [a, cpuA] = [await ler(), await window.bancada.cpu()]
  ligar(true)
  await esperar(c.medir)
  ligar(false)
  const [d, cpuD] = [await ler(), await window.bancada.cpu()]
  const dif = (campo: string): number => Number(d[campo] ?? 0) - Number(a[campo] ?? 0)
  const amostras = lerAmostras()
  const lidos = amostras.filter((x) => x.quadro >= 0)
  const latencias = lidos.map((x) => x.latenciaMs)
  const saltos = lidos.slice(1).map((x, i) => x.quadro - lidos[i].quadro)
  const intervalos = lidos.slice(1).map((x, i) => x.mostrado - lidos[i].mostrado)
  window.bancada.resultado({
    papel: 'assiste',
    som: picoDoSom(),
    ...entrada(),
    codec: d.mime,
    decoder: d.decoderImplementation,
    tamanho: `${d.frameWidth}x${d.frameHeight}`,
    recebidosFps: dif('framesReceived') / c.medir,
    decodificadosFps: dif('framesDecoded') / c.medir,
    distintosFps: new Set(lidos.map((x) => x.quadro)).size / c.medir,
    cobertura: lidos.length > 1 ? new Set(lidos.map((x) => x.quadro)).size / (lidos.at(-1)!.quadro - lidos[0].quadro + 1) : 0,
    maiorSalto: Math.max(0, ...saltos),
    ilegiveis: amostras.length - lidos.length,
    descartados: dif('framesDropped'),
    congelou: dif('freezeCount'),
    perdidos: dif('packetsLost'),
    decodeMs: (dif('totalDecodeTime') / Math.max(1, dif('framesDecoded'))) * 1000,
    bufferMs: (dif('jitterBufferDelay') / Math.max(1, dif('jitterBufferEmittedCount'))) * 1000,
    mbps: (dif('bytesReceived') * 8) / c.medir / 1e6,
    latenciaMs: media(latencias),
    latenciaP95: percentil(latencias, 0.95),
    intervaloP99: percentil(intervalos, 0.99),
    cpuNucleos: (cpuD - cpuA) / c.medir
  })
}
