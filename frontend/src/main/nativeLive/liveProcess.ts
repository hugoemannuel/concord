import type { Readable, Writable } from 'stream'
import {
  parseNativeLiveEvent,
  type NativeLiveCommand,
  type NativeLiveEvent,
  type NativeLiveQuality
} from '../../shared/nativeLive'
import { reportHelperExit } from '../errorReport/mainErrors'

// O processo do helper concord-live de uma live: manda os comandos (um JSON
// por linha no stdin) e entrega os eventos validados. stdin aberto até o fim:
// se a Salinha morrer, o pipe fecha e o helper para a live e sai sozinho.

/** O que usamos de um ChildProcess (o teste passa um falso). */
export interface LiveChild {
  stdin: Writable | null
  stdout: Readable | null
  on(
    event: 'close',
    listener: (code: number | null, signal: NodeJS.Signals | null) => void
  ): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
  kill(): boolean
}

export type SpawnLive = (path: string) => LiveChild

/** Depois do `stop`, quanto o helper tem para sair da sala antes do kill. */
export const STOP_GRACE_MS = 3000
/**
 * Da fonte escolhida ao vídeo publicado na sala: passou disso, o motor travou.
 * Depois de publicar, a falta do primeiro quadro é vigiada pelo próprio helper.
 */
export const ON_AIR_MS = 20_000

/** Junta os pedaços do stdout em linhas inteiras (o pipe corta onde quiser). */
export class LineBuffer {
  private rest = ''

  push(chunk: string): string[] {
    const lines = (this.rest + chunk).split('\n')
    this.rest = lines.pop() ?? ''
    return lines.map((line) => line.trim()).filter(Boolean)
  }
}

export class LiveProcess {
  private child: LiveChild | null = null
  private ended = false
  private killTimer: ReturnType<typeof setTimeout> | null = null
  /** Não foi ao ar a tempo. */
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private published = false
  private onGone: (() => void)[] = []

  constructor(
    private readonly spawnLive: SpawnLive,
    private readonly onEvent: (event: NativeLiveEvent) => void,
    private readonly log: (message: string) => void = () => {}
  ) {}

  get running(): boolean {
    return this.child !== null
  }

  /**
   * Abre o helper e manda o `start`; false = não abriu. `picked`: a fonte já foi
   * escolhida (Windows); sem ela o prazo só conta depois do seletor do sistema (Linux).
   */
  start(path: string, start: NativeLiveCommand, picked = false): boolean {
    if (this.child) return false
    let child: LiveChild
    try {
      child = this.spawnLive(path)
    } catch (error) {
      this.log(`helper não abriu: ${String(error)}`)
      return false
    }
    this.child = child
    this.ended = false
    this.published = false
    this.watch(child)
    this.write({ cmd: 'start', ...start })
    if (picked) this.expectOnAir()
    return true
  }

  setQuality(quality: NativeLiveQuality): void {
    this.write({ cmd: 'quality', quality })
  }

  setPreview(on: boolean): void {
    this.write({ cmd: 'preview', on })
  }

  /** Encerra e espera sair: a live recomeça em seguida (outra sala). */
  halt(): Promise<void> {
    if (!this.child) return Promise.resolve()
    const gone = new Promise<void>((resolve) => this.onGone.push(resolve))
    this.stop()
    return gone
  }

  /**
   * Pede para sair da sala; sem resposta em STOP_GRACE_MS, mata. Quem pediu já sabe
   * que acabou: nada mais dela chega ao app, que pode estar começando outra.
   */
  stop(): void {
    const child = this.child
    if (!child || this.killTimer) return
    this.ended = true
    this.clearWatchdog()
    this.write({ cmd: 'stop' })
    child.stdin?.end()
    this.killTimer = setTimeout(() => child.kill(), STOP_GRACE_MS)
  }

  private write(command: Record<string, unknown>): void {
    const stdin = this.child?.stdin
    if (!stdin || stdin.writableEnded) return
    stdin.write(`${JSON.stringify(command)}\n`)
  }

  private watch(child: LiveChild): void {
    const lines = new LineBuffer()
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      for (const line of lines.push(chunk)) this.handleLine(line)
    })
    // Pipe quebrado (helper morreu no meio de uma escrita) vira o fim abaixo.
    child.stdin?.on('error', () => {})
    child.on('error', (error) => {
      this.log(`helper: ${error.message}`)
      this.finish(child, null)
    })
    // Não o `exit`: nele o motivo do fim ainda pode estar no pipe.
    child.on('close', (code, signal) => this.finish(child, code, signal))
  }

  private handleLine(line: string): void {
    const event = this.ended ? null : parseNativeLiveEvent(line)
    if (!event) return
    if (event.event === 'capturing') this.expectOnAir()
    if (event.event === 'published') {
      this.published = true
      this.clearWatchdog()
    }
    if (event.event === 'ended') this.ended = true
    this.onEvent(event)
  }

  /** No Windows o primeiro quadro só vem depois de publicar: aí não há mais prazo. */
  private expectOnAir(): void {
    if (this.published) return
    this.clearWatchdog()
    this.watchdog = setTimeout(() => this.giveUp(), ON_AIR_MS)
  }

  private clearWatchdog(): void {
    if (this.watchdog) clearTimeout(this.watchdog)
    this.watchdog = null
  }

  /** Travou antes de ir ao ar: quem pediu a live já segue pelo Chromium. */
  private giveUp(): void {
    const message = `não foi ao ar em ${ON_AIR_MS} ms`
    this.log(message)
    this.fail(message, 'timeout')
    this.stop()
  }

  private fail(message: string, reason: string): void {
    this.ended = true
    this.onEvent({ event: 'error', code: 'helper_failed', message })
    this.onEvent({ event: 'ended', reason })
  }

  /** O processo acabou: se não disse por quê (nem pediram para parar), foi falha. */
  private finish(
    child: LiveChild,
    code: number | null,
    signal: NodeJS.Signals | null = null
  ): void {
    if (this.child !== child) return
    this.child = null
    if (this.killTimer) clearTimeout(this.killTimer)
    this.killTimer = null
    this.clearWatchdog()
    this.onGone.splice(0).forEach((resolve) => resolve())
    if (this.ended) return
    this.log(`helper saiu sem avisar (código ${code})`)
    reportHelperExit('concord-live', code, signal)
    this.fail(`saiu com código ${code}`, 'helper_exit')
  }
}
