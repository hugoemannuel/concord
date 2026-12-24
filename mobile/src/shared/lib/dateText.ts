// Data e hora digitadas com o teclado numérico ("24/12/2026" e "20:30"). Puro.

const digits = (text: string, max: number): string => text.replace(/\D/g, '').slice(0, max)
const join = (parts: string[], separator: string): string => parts.filter(Boolean).join(separator)

/** Põe as barras enquanto a pessoa digita. */
export function maskDate(text: string): string {
  const d = digits(text, 8)
  return join([d.slice(0, 2), d.slice(2, 4), d.slice(4)], '/')
}

/** Põe os dois-pontos enquanto a pessoa digita. */
export function maskTime(text: string): string {
  const d = digits(text, 4)
  return join([d.slice(0, 2), d.slice(2)], ':')
}

/** "24/12/2026" → "2026-12-24"; '' se incompleta ou se o dia não existe. */
export function isoDateOf(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!match) return ''
  const [, day, month, year] = match.map(Number)
  const date = new Date(year, month - 1, day)
  const exists = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return exists ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

/** "2026-12-24" → "24/12/2026". */
export function dateTextOf(iso: string): string {
  return iso.slice(0, 10).split('-').reverse().join('/')
}

export const isTime = (text: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(text)
