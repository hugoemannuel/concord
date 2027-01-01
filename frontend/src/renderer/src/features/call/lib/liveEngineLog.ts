import type { NativeLiveErrorCode } from '../../../../../shared/nativeLive'
import type { NativeLiveChoice } from './nativeLiveChoice'
import { failureName } from './screenStartTelemetry'

// O que aconteceu com o motor da minha live (docs/adr/0136), até a telemetria levar:
// caiu para o Chromium, recomeçou, nem foi tentado, e que codificadores a placa recusou.
// O detalhe é técnico ("quando · motivo · há quanto tempo · erro"), não é texto de tela.

export interface EngineEvent {
  type: 'motor_caiu' | 'motor_nao_usado' | 'motor_recomecou' | 'encoder_recusado'
  detail: string
  at: number
}

/** Os que cabem num pedido, junto dos outros eventos. */
const MAX_EVENTS = 8
/** O servidor corta o detalhe em 120 bytes. */
const MAX_MESSAGE = 60

let events: EngineEvent[] = []

function note(type: EngineEvent['type'], detail: string, at = Date.now()): void {
  events = [...events, { type, detail, at }].slice(-MAX_EVENTS)
}

/** Leva e limpa os que têm pelo menos `olderThan` ms. */
export function takeEngineEvents(olderThan = 0, now = Date.now()): EngineEvent[] {
  // O relógio do computador pode voltar: um evento "do futuro" acabou de acontecer.
  const ready = events.filter((event) => Math.max(0, now - event.at) >= olderThan)
  events = events.filter((event) => !ready.includes(event))
  return ready
}

export function noteEngineSkipped(why: string, at?: number): void {
  note('motor_nao_usado', why, at)
}

/** "NVENC H.265 3840x2160@60 · nenhum quadro": o helper já manda assim. */
export function noteRefusedEncoders(refused: string[]): void {
  refused.forEach((encoder) => note('encoder_recusado', encoder))
}

/** Por que esta live nem tenta o motor novo; null = não é o caso de dizer (Linux, sem ele). */
export function whySkipped({ availability, failed }: NativeLiveChoice): string | null {
  if (!availability) return 'consulta demorou'
  if (!availability.available) return availability.why ?? null
  return failed ? 'falhou antes' : null
}

/** As únicas mensagens que vão: vêm do driver. A da conexão pode ter o endereço com o token. */
const FROM_DRIVER = new Set<NativeLiveErrorCode>(['encoder_failed', 'capture_failed'])

/** O processo morreu sozinho: só o número (3221225477 = violação de acesso no Windows). O resto pode ter a pasta da pessoa. */
const EXIT_CODE = /^saiu com código -?\d+$/

/** O que da mensagem do helper pode ir. */
function safeMessage(code: NativeLiveErrorCode, message: string): string {
  if (code === 'helper_failed') return EXIT_CODE.test(message) ? message : ''
  return FROM_DRIVER.has(code) ? message.slice(0, MAX_MESSAGE).trim() : ''
}

/** O código do helper; `token` = o servidor nem deu a entrada; `recusou` = o main não abriu. */
function reasonOf(failure: unknown): string {
  if (failure instanceof Error) return 'token'
  return failure == null ? 'recusou' : failureName(failure)
}

/** Uma ida ao ar pelo motor novo, do pedido até acabar. */
export class EngineRun {
  private since: number
  private moment: string
  private message = ''

  constructor(
    resume: boolean,
    private readonly now: () => number = () => performance.now()
  ) {
    this.since = now()
    this.moment = resume ? 'ao recomeçar' : 'ao iniciar'
  }

  wentLive(): void {
    this.since = this.now()
    this.moment = 'no ar'
  }

  error(code: NativeLiveErrorCode, message: string): void {
    this.message = safeMessage(code, message)
  }

  /** Não segue por aqui: o Chromium assume (ou a pessoa escolhe a tela de novo). */
  fell(failure: unknown): void {
    note('motor_caiu', [this.describe(reasonOf(failure)), this.message].filter(Boolean).join(' · '))
  }

  /** A sala caiu e a mesma live vai recomeçar por aqui. */
  restarted(reason: string): void {
    note('motor_recomecou', this.describe(reason))
  }

  private describe(reason: string): string {
    return `${this.moment} · ${reason} · ${Math.round((this.now() - this.since) / 1000)} s`
  }
}
