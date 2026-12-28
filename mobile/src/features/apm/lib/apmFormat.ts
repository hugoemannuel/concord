// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/apmFormat.ts): mantenha os dois iguais.
import type { ApmRange } from '../api/apmTypes'

export const APM_RANGES: { key: ApmRange; label: string; title: string }[] = [
  { key: '5m', label: '5 min', title: 'Últimos 5 minutos' },
  { key: '30m', label: '30 min', title: 'Últimos 30 minutos' },
  { key: '6h', label: '6 h', title: 'Últimas 6 horas' },
  { key: '24h', label: '24 h', title: 'Últimas 24 horas' },
  { key: '3d', label: '3 dias', title: 'Últimos 3 dias' },
  { key: '7d', label: '7 dias', title: 'Últimos 7 dias' },
  { key: '14d', label: '14 dias', title: 'Últimos 14 dias' }
]

const decimal = (value: number, digits: number): string =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: digits })

/** Milissegundos, segundos, minutos ou horas, o que ficar mais curto de ler. */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms <= 0) return '0 ms'
  if (ms >= 3_600_000) return `${decimal(ms / 3_600_000, 1)} h`
  if (ms >= 60_000) return `${decimal(ms / 60_000, 1)} min`
  if (ms >= 1000) return `${decimal(ms / 1000, ms >= 10_000 ? 0 : 1)} s`
  return `${decimal(ms, ms >= 100 ? 0 : 1)} ms`
}

export function formatRate(perMin: number): string {
  if (!Number.isFinite(perMin) || perMin <= 0) return '0 por min'
  return `${decimal(perMin, perMin >= 100 ? 0 : 1)} por min`
}

/** Porcentagem sem esconder o pouco: 0,02% não vira 0%. */
export function formatPct(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%'
  if (pct < 0.01) return 'menos de 0,01%'
  return `${decimal(pct, pct >= 10 ? 0 : pct >= 1 ? 1 : 2)}%`
}

export const formatCount = (count: number): string => count.toLocaleString('pt-BR')

/** "1 rota", "12 rotas" ou, com filtro, "3 de 12 rotas". */
export function shownLabel(shown: number, total: number, one: string, many: string): string {
  const all = `${formatCount(total)} ${total === 1 ? one : many}`
  return shown === total ? all : `${formatCount(shown)} de ${all}`
}

const CLOCK: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }
const DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' }

/** Dia e hora; texto vazio se a data não presta. */
export function formatWhen(iso: string | null | undefined): string {
  const date = new Date(iso ?? '')
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('pt-BR', { ...DAY, ...CLOCK })
}

export function formatClock(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('pt-BR', CLOCK)
}

const sameDay = (a: string, b: string): boolean =>
  new Date(a).toDateString() === new Date(b).toDateString()

/** Como mostrar os pontos de um intervalo: tudo no mesmo dia, só a hora. */
export function pointLabelFor(from: string, to: string): (iso: string) => string {
  return sameDay(from, to) ? formatClock : formatWhen
}

/** "às 10:00" no mesmo dia de `now`; senão, "em 26/12, 10:00". */
export function formatSince(iso: string, now: string): string {
  return sameDay(iso, now) ? `às ${formatClock(iso)}` : `em ${formatWhen(iso)}`
}

/** "27/12, 10:00 a 10:05"; em dias diferentes, o dia vai nos dois lados. */
export function periodLabel(from: string, to: string): string {
  return `${formatWhen(from)} a ${pointLabelFor(from, to)(to)}`
}

export function formatSegmentRange(minMs: number, maxMs: number): string {
  if (maxMs <= 0) return `mais de ${formatDuration(minMs)}`
  return `${formatDuration(minMs)} a ${formatDuration(maxMs)}`
}
