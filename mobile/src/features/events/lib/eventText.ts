// Textos do evento: cópia adaptada do desktop (frontend/.../events/lib: eventText, recurrence, duration, eventTime).

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'

export function goingText(count: number): string {
  if (count === 0) return 'Ninguém confirmou ainda'
  return count === 1 ? '1 vai' : `${count} vão`
}

// Domingo = 0, como Date.getDay().
const WEEKDAYS = ['Todo domingo', 'Toda segunda-feira', 'Toda terça-feira', 'Toda quarta-feira', 'Toda quinta-feira', 'Toda sexta-feira', 'Todo sábado']

export function recurrenceLabel(rule: Recurrence, startsAt: Date): string {
  if (rule === 'daily') return 'Todo dia'
  if (rule === 'weekly') return WEEKDAYS[startsAt.getDay()]
  if (rule !== 'monthly') return 'Não repete'
  const day = startsAt.getDate()
  return `Todo dia ${day} do mês${day > 28 ? ' (nos meses mais curtos, no último dia)' : ''}`
}

const DURATIONS: Record<number, string> = { 30: '30 minutos', 60: '1 hora', 120: '2 horas', 180: '3 horas', 240: '4 horas' }
export const durationLabel = (minutes: number): string => DURATIONS[minutes] ?? `${minutes} minutos`

const WHEN = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const HOUR_MINUTE = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** "qua., 2 de dez. 20:30". */
export const formatWhen = (iso: string): string => WHEN.format(new Date(iso))

/** A hora em que a sala fecha (início + duração). */
export const endTimeLabel = (startIso: string, minutes: number): string => HOUR_MINUTE.format(new Date(Date.parse(startIso) + minutes * 60_000))

/** Tocar na resposta que já está marcada tira a resposta. */
export const nextRsvp = (current: boolean | null, clicked: boolean): boolean | null => (current === clicked ? null : clicked)

export function roomText(voiceChannelId: string | null, roomName: string | null): string {
  if (!voiceChannelId) return 'A sala abre na hora de começar; só entra quem confirmou presença.'
  return roomName ? `Sala aberta: #${roomName}` : 'Sala aberta'
}
