// Eventos de XP multiplicado (issue #728): o que o servidor manda, o nome de
// cada tipo e os textos da faixa e do aviso. Puro.

export type XpEventKind =
  'weekend' | 'happy_hour' | 'madrugada' | 'feriado' | 'surpresa' | 'maratona'

export interface XpEvent {
  id: number
  kind: XpEventKind
  /** Multiplicador em % (200 = 2x). */
  percent: number
  starts_at: string
  ends_at: string
  /** Nome do feriado (só no Feriado Especial). */
  holiday?: string
}

const NAMES: Record<XpEventKind, string> = {
  weekend: 'Weekend XP',
  happy_hour: 'Happy Hour',
  madrugada: 'Madrugada Premiada',
  feriado: 'Feriado Especial',
  surpresa: 'Evento Surpresa',
  maratona: 'Maratona Salinha'
}

export function xpEventName(event: XpEvent): string {
  const name = NAMES[event.kind]
  return event.kind === 'feriado' && event.holiday ? `${name}: ${event.holiday}` : name
}

/** 200 → "2x"; 250 → "2,5x". */
export function multiplierLabel(percent: number): string {
  return `${String(percent / 100).replace('.', ',')}x`
}

export function isLive(event: XpEvent | null, now: number): boolean {
  if (!event) return false
  return now >= Date.parse(event.starts_at) && now < Date.parse(event.ends_at)
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** Tempo até o fim: "12:04" abaixo de 1 h, "2 h 05 min" abaixo de 1 dia, "1 d 23 h". */
export function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(totalSec / 86_400)
  const hours = Math.floor((totalSec % 86_400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  if (days > 0) return `${days} d ${pad(hours)} h`
  if (hours > 0) return `${hours} h ${pad(minutes)} min`
  return `${pad(minutes)}:${pad(totalSec % 60)}`
}

/** Identifica o evento para não repetir o aviso de início ("" = nenhum). */
export function xpEventKey(event: XpEvent | null): string {
  return event ? `${event.kind}@${event.starts_at}` : ''
}

export function startToastText(event: XpEvent): string {
  return `${xpEventName(event)} começou: ${multiplierLabel(event.percent)} XP nas salas de voz`
}

/** O evento do corpo `{ active }` (GET e WS `xp:event`); inválido vira null. */
export function parseXpEventView(body: unknown): XpEvent | null {
  const active = (body as { active?: Partial<XpEvent> } | null)?.active
  if (!active || !(active.kind && Object.hasOwn(NAMES, active.kind))) return null
  if (typeof active.percent !== 'number' || !active.starts_at || !active.ends_at) return null
  return active as XpEvent
}
