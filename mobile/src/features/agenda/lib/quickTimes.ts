// Cópia adaptada do desktop (frontend/src/renderer/src/features/agenda/lib/quickTimes.ts): mantenha as regras iguais.
// Horários rápidos de agendar e de lembrar, no relógio do aparelho. O servidor
// recebe o instante em ISO (UTC).

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** Até quando dá para agendar e pedir lembrete (os mesmos limites do servidor). */
export const MAX_SCHEDULE_DAYS = 30
export const MAX_REMIND_DAYS = 365

const MORNING = 9
const EVENING = 20
const MONDAY = 1

export interface QuickTime {
  id: string
  label: string
  at: Date
}

/** `days` dias depois, às `hour` em ponto (hora local). */
function dayAt(now: Date, days: number, hour: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour)
}

/** Dias até a próxima segunda (hoje sendo segunda, a da semana que vem). */
function daysToMonday(now: Date): number {
  return (MONDAY - now.getDay() + 7) % 7 || 7
}

const after = (now: Date, minutes: number): Date => new Date(now.getTime() + minutes * MINUTE)

const tomorrow = (now: Date): QuickTime => ({
  id: 'tomorrow',
  label: 'Amanhã às 9 h',
  at: dayAt(now, 1, MORNING)
})

/**
 * Atalhos de "Enviar depois". "Hoje à noite" some quando falta menos de uma
 * hora para as 20 h; "Segunda", no domingo (é o mesmo que amanhã).
 */
export function scheduleTimes(now: Date): QuickTime[] {
  const evening = dayAt(now, 0, EVENING)
  const monday = daysToMonday(now)
  return [
    { id: 'hour', label: 'Em 1 hora', at: after(now, 60) },
    ...(evening.getTime() - now.getTime() > 60 * MINUTE
      ? [{ id: 'evening', label: 'Hoje à noite', at: evening }]
      : []),
    tomorrow(now),
    ...(monday > 1
      ? [{ id: 'monday', label: 'Segunda às 9 h', at: dayAt(now, monday, MORNING) }]
      : [])
  ]
}

/** Atalhos de "Me lembrar". No domingo, "próxima semana" é a segunda da outra semana. */
export function remindTimes(now: Date): QuickTime[] {
  const monday = daysToMonday(now)
  return [
    { id: '20min', label: 'Em 20 minutos', at: after(now, 20) },
    { id: 'hour', label: 'Em 1 hora', at: after(now, 60) },
    { id: '3hours', label: 'Em 3 horas', at: after(now, 180) },
    tomorrow(now),
    { id: 'week', label: 'Próxima semana', at: dayAt(now, monday > 1 ? monday : 8, MORNING) }
  ]
}

/** Erro da data escolhida na mão, ou null se vale. */
export function whenError(iso: string | null, now: Date, maxDays: number): string | null {
  if (!iso) return 'Escolha a data e a hora.'
  const time = Date.parse(iso)
  if (time <= now.getTime()) return 'Escolha um horário que ainda não passou.'
  if (time > now.getTime() + maxDays * DAY) {
    return maxDays === MAX_REMIND_DAYS ? 'O limite é de 1 ano.' : `O limite é de ${maxDays} dias.`
  }
  return null
}

const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const DATE = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
const DATE_YEAR = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

/** Dias de calendário entre hoje e a data (0 = hoje, 1 = amanhã, -1 = ontem). */
function calendarDays(at: Date, now: Date): number {
  return Math.round((dayAt(at, 0, 0).getTime() - dayAt(now, 0, 0).getTime()) / DAY)
}

const RELATIVE: Record<number, string> = { [-1]: 'ontem', 0: 'hoje', 1: 'amanhã' }

/** "hoje às 20:00", "amanhã às 09:00", "seg., 28 de dez. às 09:00". */
export function whenLabel(at: Date, now: Date): string {
  const sameYear = at.getFullYear() === now.getFullYear()
  const day = RELATIVE[calendarDays(at, now)] ?? (sameYear ? DATE : DATE_YEAR).format(at)
  return `${day} às ${TIME.format(at)}`
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** A data e a hora nos campos de texto: "21/12/2026" e "09:05". */
export const dateField = (at: Date): string => `${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${at.getFullYear()}`
export const timeField = (at: Date): string => `${pad(at.getHours())}:${pad(at.getMinutes())}`

/** Põe as barras (ou os dois-pontos) enquanto se digita só números. */
function mask(text: string, sizes: number[], separator: string): string {
  const digits = text.replace(/\D/g, '')
  const parts: string[] = []
  let from = 0
  for (const size of sizes) {
    if (from < digits.length) parts.push(digits.slice(from, from + size))
    from += size
  }
  return parts.join(separator)
}

export const maskDate = (text: string): string => mask(text, [2, 2, 4], '/')
export const maskTime = (text: string): string => mask(text, [2, 2], ':')

/** Os dois campos → ISO; null se a data ou a hora não existe (31/02, 25:00). */
export function parseFields(date: string, time: string): string | null {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date)
  const t = /^(\d{2}):(\d{2})$/.exec(time)
  if (!d || !t) return null
  const at = new Date(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(t[1]), Number(t[2]))
  return dateField(at) === date && timeField(at) === time ? at.toISOString() : null
}
