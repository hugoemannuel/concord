// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/format.ts): mantenha os dois iguais.
// Números e datas do painel do time, no jeito brasileiro. `timeZone` só existe
// para os testes (o app usa o fuso do aparelho).

const NUMBER = new Intl.NumberFormat('pt-BR')

/** 1234567 → "1.234.567". */
export function countLabel(n: number): string {
  return NUMBER.format(n)
}

/** "1 chamada", "3 chamadas". */
export function plural(n: number, one: string, many: string): string {
  return `${countLabel(n)} ${n === 1 ? one : many}`
}

function part(iso: string, options: Intl.DateTimeFormatOptions, timeZone?: string): string {
  return new Intl.DateTimeFormat('pt-BR', { ...options, timeZone }).format(new Date(iso))
}

/** "14/12/2026". */
export function dateLabel(iso: string, timeZone?: string): string {
  return part(iso, { day: '2-digit', month: '2-digit', year: 'numeric' }, timeZone)
}

/** "13:05". */
export function clockLabel(iso: string, timeZone?: string): string {
  return part(iso, { hour: '2-digit', minute: '2-digit' }, timeZone)
}

/** "14/12/2026 13:05". */
export function dateTimeLabel(iso: string, timeZone?: string): string {
  return `${dateLabel(iso, timeZone)} ${clockLabel(iso, timeZone)}`
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "agora", "há 5 min", "há 3 h", "há 2 dias"; passou de 30 dias, a data. */
export function relativeLabel(iso: string, now: Date, timeZone?: string): string {
  const ms = Math.max(0, now.getTime() - new Date(iso).getTime())
  if (ms < MINUTE) return 'agora'
  if (ms < HOUR) return `há ${Math.floor(ms / MINUTE)} min`
  if (ms < DAY) return `há ${Math.floor(ms / HOUR)} h`
  const days = Math.floor(ms / DAY)
  if (days <= 30) return `há ${plural(days, 'dia', 'dias')}`
  return `em ${dateLabel(iso, timeZone)}`
}
