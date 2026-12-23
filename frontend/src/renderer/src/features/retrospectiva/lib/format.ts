const number = new Intl.NumberFormat('pt-BR')
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
]
const HOUR = 3600
const FILM_HOURS = 2

export const count = (n: number): string => number.format(n)

/** O espaço não quebra: o número nunca fica sozinho no fim da linha. */
export const plural = (n: number, one: string, many: string): string => `${count(n)}\u00a0${n === 1 ? one : many}`

/** "2026-12-01" → "1º de dezembro", sem quebrar no meio (sem Date: a data já vem em Brasília). */
export function dayLabel(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${day === 1 ? '1º' : day}\u00a0de\u00a0${MONTHS[month - 1]}`
}

/** O número grande da tela: horas cheias ou, abaixo de uma hora, minutos. */
export function bigTime(seconds: number): { value: number; unit: string } {
  const hours = Math.floor(seconds / HOUR)
  if (hours > 0) return { value: hours, unit: hours === 1 ? 'hora' : 'horas' }
  const minutes = Math.max(1, Math.floor(seconds / 60))
  return { value: minutes, unit: minutes === 1 ? 'minuto' : 'minutos' }
}

export function longTime(seconds: number): string {
  const hours = Math.floor(seconds / HOUR)
  const minutes = Math.floor((seconds % HOUR) / 60)
  if (hours === 0) return `${minutes}min`
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}min`
}

/** O tempo de call em algo que dá para imaginar; null quando é pouco. */
export function listenedAs(seconds: number): string | null {
  const hours = seconds / HOUR
  if (hours >= 48) {
    const days = Math.floor(hours / 24)
    const almost = hours / 24 - days > 0.75 ? days + 1 : null
    return `Dá ${almost ? `quase ${almost}` : days} dias inteiros de fone na orelha.`
  }
  const films = Math.floor(hours / FILM_HOURS)
  return films >= 2 ? `Dá para ver ${films} filmes seguidos, com pipoca.` : null
}

export type DayPeriod = 'madrugada' | 'manha' | 'tarde' | 'noite'

export function period(hour: number): DayPeriod {
  if (hour < 5) return 'madrugada'
  if (hour < 12) return 'manha'
  return hour < 18 ? 'tarde' : 'noite'
}
