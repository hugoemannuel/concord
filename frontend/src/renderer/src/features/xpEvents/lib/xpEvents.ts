// Eventos de XP multiplicado (issue #728): o que o servidor manda, o nome de
// cada tipo e os textos da faixa e do aviso. Puro.

export type XpEventKind =
  'weekend' | 'happy_hour' | 'madrugada' | 'feriado' | 'surpresa' | 'maratona'

export interface XpEvent {
  id: number
  kind: XpEventKind
  /** Título opcional configurado pelo time (eventos manuais). */
  title?: string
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
  const custom = event.title?.trim()
  if (custom) return custom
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

/** O evento valendo agora; o próximo que já começou vale antes de o servidor confirmar. */
export function liveXpEvent(
  active: XpEvent | null,
  next: XpEvent | null,
  now: number
): XpEvent | null {
  return [active, next].find((e) => isLive(e, now)) ?? null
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

/** O corpo do GET e do WS `xp:event`: o evento valendo e o próximo (null = nenhum). */
export interface XpEventView {
  active: XpEvent | null
  next: XpEvent | null
}

/** Um evento do servidor; inválido vira null. */
function parseXpEvent(raw: Partial<XpEvent> | null | undefined): XpEvent | null {
  if (!raw || !(raw.kind && Object.hasOwn(NAMES, raw.kind))) return null
  if (raw.title !== undefined && typeof raw.title !== 'string') return null
  if (typeof raw.percent !== 'number' || !raw.starts_at || !raw.ends_at) return null
  return raw as XpEvent
}

/** O corpo `{ active, next }` (GET e WS `xp:event`); o que for inválido vira null. */
export function parseXpEventView(body: unknown): XpEventView {
  const view = body as { active?: Partial<XpEvent>; next?: Partial<XpEvent> } | null
  return { active: parseXpEvent(view?.active), next: parseXpEvent(view?.next) }
}
