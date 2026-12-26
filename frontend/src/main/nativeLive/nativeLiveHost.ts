import {
  nativeLiveEnd,
  parseNativeLiveQuality,
  parseNativeLiveStart,
  type NativeLiveCommand,
  type NativeLiveEvent,
  type NativeLivePick,
  type NativeLiveStart
} from '../../shared/nativeLive'
import type { ScreenPicker } from '../screen/screenShareHandlers'
import { parseBoolean } from '../window/ipcGuard'
import { LiveProcess, type SpawnLive } from './liveProcess'
import { LiveSourceGrant, type HeldSource } from './liveSource'

// A live nativa vista do main, sem Electron (os canais ficam no setupNativeLive):
// guarda a fonte escolhida, confere para onde a live vai, abre o helper e avisa o
// que só o main sabe (janela minimizada, sem som). O renderer pede; não decide a
// fonte nem o servidor.

export interface NativeLiveHostDeps {
  spawnLive: SpawnLive
  helperPath: () => string
  /** Windows: a fonte vem do modal do app. No Linux, do seletor do sistema (o helper abre). */
  picksInApp: boolean
  picker: Pick<ScreenPicker, 'pick' | 'prefer' | 'warnWindowHidden' | 'warnNoWindowSound'>
  /** Confere a fonte (restaura a janela minimizada) e a põe no formato do helper. */
  resolveSource: (sourceId: string) => Promise<HeldSource | null>
  isOwnServer: (url: string) => boolean
  appPid: number
  /** Onde o motivo de uma live sem som fica escrito. */
  logPath: () => string
  send: (event: NativeLiveEvent) => void
  log: (message: string) => void
}

export class NativeLiveHost {
  private readonly live: LiveProcess
  private readonly grant = new LiveSourceGrant()
  /** O `start` mais novo; parar (ou pedir outro) enquanto ele espera o cancela. */
  private ticket = 0
  /** A live no ar é de uma janela e pediu som. */
  private wantsWindowSound = false

  constructor(private readonly d: NativeLiveHostDeps) {
    this.live = new LiveProcess(d.spawnLive, (event) => this.onEvent(event), d.log)
  }

  /** Abre o seletor do app; a fonte escolhida fica guardada aqui, para o próximo `start`. */
  async pick(): Promise<NativeLivePick> {
    const sourceId = this.d.picksInApp ? await this.d.picker.pick() : null
    if (sourceId === null) return { status: 'cancelled' }
    const held = await this.d.resolveSource(sourceId).catch(() => null)
    if (!held) {
      this.d.log(`fonte ${sourceId} não encontrada`)
      return { status: 'missing' }
    }
    this.grant.choose(held)
    return { status: 'picked', kind: held.source.kind }
  }

  async start(payload: unknown): Promise<boolean> {
    const start = parseNativeLiveStart(payload)
    if (!start || !this.d.isOwnServer(start.url)) return false
    const held = start.resume ? this.grant.again() : this.grant.take()
    if (!held && (this.d.picksInApp || start.resume)) return false
    const ticket = ++this.ticket
    // Uma por vez: a anterior (saindo, ou na sala que deixou de valer) acaba antes.
    await this.live.halt()
    return ticket === this.ticket && this.open(start, held)
  }

  setQuality(payload: unknown): void {
    const quality = parseNativeLiveQuality(payload)
    if (quality) this.live.setQuality(quality)
  }

  setPreview(payload: unknown): void {
    const on = parseBoolean(payload)
    if (on !== null) this.live.setPreview(on)
  }

  stop(): void {
    this.ticket++
    this.grant.clear()
    this.live.stop()
  }

  /** O motor falhou (ou foi desligado no seletor): o Chromium segue com a mesma fonte. */
  handOver(): string | null {
    const held = this.grant.handOver()
    // Pode estar no ar ainda (a sala trocou e não deu para recomeçar nela).
    this.ticket++
    this.live.stop()
    if (held) this.d.picker.prefer(held.id)
    return held?.id ?? null
  }

  private open(start: NativeLiveStart, held: HeldSource | null): boolean {
    const { url, token, quality, simulcast, audio, codec, preview } = start
    const command: NativeLiveCommand = { url, token, quality, simulcast, audio, codec, preview }
    if (held) Object.assign(command, { source: held.source, border: false, appPid: this.d.appPid })
    this.wantsWindowSound = audio && held?.source.kind === 'window'
    this.d.log(`iniciando (${quality.width}x${quality.height}@${quality.fps}, ${codec})`)
    const opened = this.live.start(this.d.helperPath(), command, held !== null)
    if (!opened) this.grant.dropped()
    return opened
  }

  private onEvent(event: NativeLiveEvent): void {
    // Estatísticas e prévias chegam a toda hora: não vão para o log.
    if (event.event !== 'stats' && event.event !== 'preview') this.d.log(JSON.stringify(event))
    this.note(event)
    this.d.send(event)
  }

  private note(event: NativeLiveEvent): void {
    if (event.event === 'published') this.notePublished(event.audio)
    else if (event.event === 'source' && event.minimized) this.d.picker.warnWindowHidden()
    else if (event.event === 'ended') this.noteEnd(event.reason)
  }

  private notePublished(audio: boolean): void {
    if (this.wantsWindowSound && !audio) this.d.picker.warnNoWindowSound(this.d.logPath())
  }

  private noteEnd(reason: string): void {
    if (nativeLiveEnd(reason) === 'clean') this.grant.clear()
    else this.grant.dropped()
  }
}
