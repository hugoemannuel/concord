import {
  nativeLiveEnd,
  type NativeLiveEnd,
  type NativeLiveEvent,
  type NativeLiveQuality,
  type NativeLiveStart
} from '../../../../../shared/nativeLive'
import type { ScreenAdaptView } from '../store/screenAdaptStore'
import type { NativeScreen } from './livekit'
import { hasLayers, nativeQuality, nativeStatsReport, stampNativeStats } from './nativeLiveChoice'
import type { PreviewImage } from './nativeLivePreview'
import { ScreenAdapt } from './screenAdapt'
import { encoderInfoFromReport, type ScreenEncoderInfo } from './screenEncoderInfo'
import { onAirProfile, type ScreenProfile } from './screenProfile'
import { qualityFor, type ScreenShareQuality } from './screenShareQuality'
import type { ScreenSound } from './screenSound'
import type { ScreenStatsInput } from './screenStats'
import { describeNativeChoice, noteScreenCodecChoice } from './screenCodecChoice'
import { EngineRun, noteRefusedEncoders } from './liveEngineLog'
import { failureName, noteLiveFailure, noteLiveStart } from './screenStartTelemetry'
import type { Stat } from './screenStatsFormat'

// Uma live pelo motor nativo, vista do renderer: pede o token do participante
// "tela", manda o helper começar e liga o mesmo controlador de degraus da live
// do Chromium (ScreenAdapt) às estatísticas que o helper manda. Ver ADR 0031 e
// 0135. Os prazos (primeiro quadro, publicar) ficam no main (liveProcess).

/** O que o renderer usa de window.api.nativeLive. */
export interface NativeLiveBridge {
  start(start: NativeLiveStart): Promise<boolean>
  setQuality(quality: NativeLiveStart['quality']): void
  stop(): void
  onEvent(cb: (event: NativeLiveEvent) => void): () => void
}

export interface NativeLiveDeps {
  bridge: NativeLiveBridge
  /** Endereço do LiveKit (o mesmo da call). */
  url: string
  /** Token e identidade do participante "tela" (rota do backend). */
  token(): Promise<{ token: string; identity: string }>
  /** Camada extra de 720p. */
  simulcast: boolean
  /** Resoluções e bitrates do motor nativo nesta máquina. */
  profile: ScreenProfile
  /** O que está sendo transmitido; null = o app não sabe (seletor do sistema, no Linux). */
  surface: 'window' | 'monitor' | null
  /** A mesma live de novo, com a fonte que já estava no ar. */
  resume: boolean
  /** Uma imagem da prévia (só no Windows; no Linux ela vem do servidor). */
  onPreview(image: PreviewImage): void
  onView(view: ScreenAdaptView | null): void
  /** A live acabou depois de começar, sem ser pelo stop(). */
  onEnded(end: NativeLiveEnd): void
}

export type NativeStartResult = 'started' | 'cancelled' | 'failed'

/** Falhas da rede ou da fonte escolhida: a próxima live pode usar o motor nativo. */
const NOT_ENGINE = new Set<unknown>(['connect_failed', 'capture_failed'])

type Published = Omit<Extract<NativeLiveEvent, { event: 'published' }>, 'event'>
type Phase = 'idle' | 'starting' | 'live' | 'done'

const sameQuality = (a: NativeLiveQuality, b: NativeLiveQuality): boolean =>
  a.width === b.width && a.height === b.height && a.fps === b.fps && a.maxBitrate === b.maxBitrate

export class NativeLiveSession implements NativeScreen {
  identity = ''
  private phase: Phase = 'idle'
  private stats: Record<string, unknown>[] = []
  private source: { width: number; height: number } | null = null
  private adapt: ScreenAdapt | null = null
  private view: ScreenAdaptView | null = null
  private startError: NativeStartResult | null = null
  /** Telemetria (ADR 0074): quando a captura começou, por que não começou e se o motor já foi anotado. */
  private capturedAt: number | null = null
  private failure: unknown = null
  private choiceNoted = false
  /** Telemetria (ADR 0136): quando e por que o motor caiu. */
  private readonly run: EngineRun
  /** Saiu com a camada extra de 720p? */
  private layers: boolean
  private limits: ScreenProfile
  /** O último degrau mandado ao helper. */
  private sent: NativeLiveQuality | null = null
  /** O que o helper publicou. */
  private published: Published = { codec: 'h264', audio: false }
  private settle: (result: NativeStartResult) => void = () => {}
  private unsubscribe: () => void = () => {}

  constructor(
    private readonly deps: NativeLiveDeps,
    private chosen: ScreenShareQuality
  ) {
    this.layers = deps.simulcast
    this.limits = deps.profile
    this.run = new EngineRun(deps.resume)
  }

  /** O degrau escolhido, até onde o codificador que abriu vai. */
  get quality(): ScreenShareQuality {
    return this.chosen
  }

  /** O que esta live oferece: na hora de publicar, a placa pode não ter aberto. */
  get profile(): ScreenProfile {
    return this.limits
  }

  /** No Linux a prévia é a própria live vinda do servidor (camada de baixo). */
  get previewFromServer(): boolean {
    return this.deps.surface === null
  }

  /** A falha foi do motor (não da rede, do token, da janela escolhida nem de quem parou). */
  get engineFault(): boolean {
    const { failure } = this
    if (failure instanceof Error || NOT_ENGINE.has(failure)) return false
    return typeof failure !== 'string' || nativeLiveEnd(failure) === 'failed'
  }

  /** O Chromium vai assumir esta live: anota quando e por quê. */
  noteFall(): void {
    this.run.fell(this.failure)
  }

  /** A sala caiu e outra sessão vai recomeçar esta live. */
  noteRestart(): void {
    this.run.restarted(failureName(this.failure))
  }

  /** Publica (no Linux, abre antes o seletor do sistema); resolve quando já está no ar (ou não deu). */
  async start(): Promise<NativeStartResult> {
    if (this.phase !== 'idle') return 'failed'
    this.phase = 'starting'
    const result = new Promise<NativeStartResult>((resolve) => (this.settle = resolve))
    try {
      const { token, identity } = await this.deps.token()
      this.identity = identity
      // Pararam a live enquanto o token vinha: não abre o helper.
      if (this.phase === 'starting') await this.open(token)
    } catch (err) {
      this.failure = err
      this.finishStart('failed')
    }
    return result
  }

  private async open(token: string): Promise<void> {
    const request = this.request(token)
    const opened = await this.deps.bridge.start(request)
    if (!opened) return this.finishStart('failed')
    // Uma troca feita enquanto ele abria foi para o helper anterior: `onPublished` a repete.
    this.sent = request.quality
    // Só agora: antes disso os eventos ainda são da live anterior (a sala trocou).
    if (this.phase === 'starting')
      this.unsubscribe = this.deps.bridge.onEvent((event) => this.handle(event))
  }

  private request(token: string): NativeLiveStart {
    // Fonte já escolhida: o tempo até o ar conta daqui (no Linux, do primeiro quadro).
    if (this.deps.surface !== null) this.capturedAt = performance.now()
    return {
      url: this.deps.url,
      token,
      quality: nativeQuality(this.chosen, {}, this.profile),
      simulcast: this.deps.simulcast,
      // No Linux o som ainda não vai junto.
      audio: this.deps.surface !== null,
      // O helper escolhe o melhor que a placa faz; no processador só se não houver placa.
      codec: 'auto',
      // O tile da minha live pede a prévia quando aparece (nativeLivePreview).
      preview: false,
      resume: this.deps.resume
    }
  }

  /** A pessoa escolheu outro degrau. */
  setQuality(quality: ScreenShareQuality): void {
    this.chosen = qualityFor(quality, this.profile)
    this.send(this.chosen)
    this.adapt?.choose(this.chosen)
  }

  private send(quality: ScreenShareQuality): void {
    const next = nativeQuality(quality, this.source ?? {}, this.profile)
    if (this.sent && sameQuality(this.sent, next)) return
    this.sent = next
    this.deps.bridge.setQuality(next)
  }

  /** Outra sessão vai continuar esta live: esta deixa de ouvir o helper, sem pará-lo. */
  detach(): void {
    if (this.phase === 'starting') this.finishStart('cancelled')
    else if (this.phase === 'live') this.cleanup()
  }

  stop(): void {
    if (this.phase === 'done' || this.phase === 'idle') return
    this.deps.bridge.stop()
    if (this.phase === 'starting') this.finishStart('cancelled')
    else this.cleanup()
  }

  get live(): boolean {
    return this.phase === 'live'
  }

  statsInput(): ScreenStatsInput | null {
    if (this.phase !== 'live') return null
    return {
      local: true,
      report: nativeStatsReport(this.stats),
      enabled: true,
      streamState: 'active',
      requestedFps: this.chosen.frameRate,
      quality: this.view,
      source: {
        width: this.source?.width ?? null,
        height: this.source?.height ?? null,
        surface: this.deps.surface
      },
      native: { gpu: this.published.gpu ?? null }
    }
  }

  encoderInfo(): ScreenEncoderInfo | null {
    if (this.phase !== 'live') return null
    return encoderInfoFromReport(
      nativeStatsReport(this.stats),
      this.view?.effective ?? null,
      this.published.codec
    )
  }

  /** Os eventos do helper; `source` (janela minimizada) já virou aviso no main. */
  private readonly handlers: {
    [E in NativeLiveEvent['event']]?: (event: Extract<NativeLiveEvent, { event: E }>) => void
  } = {
    capturing: ({ width, height }) => this.onCapturing(width, height),
    stats: ({ stats }) => this.onStats(stats),
    published: (event) => this.onPublished(event),
    preview: (image) => this.deps.onPreview(image),
    error: ({ code, message }) => {
      this.run.error(code, message)
      this.onStartError(code)
    },
    ended: ({ reason }) => this.onEnded(reason)
  }

  private handle<E extends NativeLiveEvent>(event: E): void {
    const handler = this.handlers[event.event] as ((event: E) => void) | undefined
    handler?.(event)
  }

  /**
   * O tamanho da fonte: no Linux antes de publicar, no Windows logo depois e a cada
   * vez que a janela muda. O bitrate e os degraus são os dele.
   */
  private onCapturing(width: number, height: number): void {
    const before = this.source
    this.source = { width, height }
    this.capturedAt ??= performance.now()
    // O aviso também vem quando só o degrau mudou.
    if (!this.adapt || (before?.width === width && before.height === height)) return
    this.adapt.follow(this.source)
    this.send(this.adapt.effective())
  }

  private onStartError(code: string): void {
    if (this.phase !== 'starting') return
    this.startError = code === 'capture_denied' ? 'cancelled' : 'failed'
    this.failure = code
  }

  /** As estatísticas do helper; a primeira depois de publicar diz onde e como o vídeo saiu. */
  private onStats(stats: Record<string, unknown>[]): void {
    this.stats = stampNativeStats(stats, Date.now())
    if (this.phase !== 'live' || this.choiceNoted) return
    const out = this.stats.find((s) => s.type === 'outbound-rtp' && s.kind === 'video') as
      Stat | undefined
    if (!out) return
    this.choiceNoted = true
    this.noteChoice(out)
    // Pediu a camada de 720p e o helper não a publicou (codec numa camada só):
    // sem ela, o controlador precisa poder descer até 720p.
    if (!this.layers || hasLayers(stats)) return
    this.layers = false
    this.watchQuality()
  }

  private noteChoice(out: Stat): void {
    const { codec, gpu } = this.published
    const efficient = out.powerEfficientEncoder
    // O helper só diz a placa quando é ela que codifica; o WebRTC, antes do 1º quadro, diz que não.
    const hardware = gpu ? true : typeof efficient === 'boolean' ? efficient : null
    noteScreenCodecChoice(describeNativeChoice(codec, hardware, this.sound()))
  }

  private sound(): ScreenSound | undefined {
    const { surface } = this.deps
    if (surface === null) return undefined
    if (!this.published.audio) return 'nenhum'
    return surface === 'window' ? 'janela' : 'sistema'
  }

  private onPublished(published: Published): void {
    if (this.phase !== 'starting') return
    this.phase = 'live'
    this.published = published
    this.run.wentLive()
    // A mesma live de novo: a placa recusa os mesmos.
    if (!this.deps.resume) noteRefusedEncoders(published.refused ?? [])
    if (this.capturedAt !== null) noteLiveStart(performance.now() - this.capturedAt)
    this.limits = onAirProfile(this.limits, published.codec, published.max)
    this.chosen = qualityFor(this.chosen, this.profile)
    this.send(this.chosen)
    this.watchQuality()
    this.settle('started')
  }

  private onEnded(reason: string): void {
    if (this.phase === 'starting') {
      this.failure ??= reason
      this.finishStart(this.startError ?? 'failed')
      return
    }
    if (this.phase !== 'live') return
    this.failure = reason
    this.cleanup()
    this.deps.onEnded(nativeLiveEnd(reason))
  }

  private finishStart(result: NativeStartResult): void {
    if (this.phase !== 'starting') return
    // Nada a parar: sem token ou sem abrir não há processo, e o que falhou já saiu.
    if (result === 'failed') noteLiveFailure('nativo', failureName(this.failure))
    this.cleanup()
    this.settle(result)
  }

  /** O controlador de degraus da live do Chromium, lendo as estatísticas do helper. */
  private watchQuality(): void {
    this.adapt?.stop()
    const source = this.source ?? {}
    const { profile } = this
    this.adapt = new ScreenAdapt(
      {
        read: async () => (this.stats.length ? nativeStatsReport(this.stats) : null),
        apply: async (step) => this.send(step),
        report: (view) => {
          this.view = view
          this.deps.onView(view)
        },
        // O helper escolhe o codec a cada live: nada a marcar para as próximas.
        softwareCodec: () => {}
      },
      this.chosen,
      source,
      this.layers,
      profile
    )
    this.adapt.start()
  }

  private cleanup(): void {
    this.phase = 'done'
    this.unsubscribe()
    this.adapt?.stop()
    this.adapt = null
    this.view = null
    this.deps.onView(null)
  }
}
