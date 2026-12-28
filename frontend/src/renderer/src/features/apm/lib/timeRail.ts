// A linha do tempo de cima: do ponto na tela ao trecho escolhido. Puro.
import type { ApmSeries, TimelinePoint } from '../api/apmTypes'
import { formatRate, periodLabel } from './apmFormat'
import { isoMinute, type ApmZoom } from './apmUrl'

/** Do primeiro ao último ponto escolhido, os dois incluídos. */
export interface RailSelection {
  start: number
  end: number
}

export type RailEdge = 'start' | 'end'

const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value))

/** O ponto embaixo do ponteiro (`fraction` de 0 a 1 na largura). */
export const indexAt = (fraction: number, count: number): number =>
  clamp(Math.floor(fraction * count), count - 1)

export const between = (a: number, b: number): RailSelection => ({
  start: Math.min(a, b),
  end: Math.max(a, b)
})

/**
 * Um toque só escolhe um pedaço em volta do ponto (1/24 do período): numa tela
 * estreita um ponto tem 2 px, e um trecho de um ponto não mostra nada.
 */
export function pickAround(index: number, count: number): RailSelection {
  const size = Math.max(1, Math.round(count / 24))
  const start = clamp(index - Math.floor(size / 2), Math.max(0, count - size))
  return { start, end: start + size - 1 }
}

const stepMs = (series: ApmSeries): number => series.bucket_minutes * 60_000

/** O trecho da URL em pontos; sem trecho, o período inteiro. */
export function selectionOf(series: ApmSeries, zoom: ApmZoom | null): RailSelection {
  const last = series.points.length - 1
  if (!zoom || last < 0) return { start: 0, end: Math.max(0, last) }
  const first = Date.parse(series.points[0].at)
  const at = (iso: string): number => (Date.parse(iso) - first) / stepMs(series)
  const start = clamp(Math.floor(at(zoom.from)), last)
  return { start, end: Math.max(start, clamp(Math.ceil(at(zoom.to)) - 1, last)) }
}

/** O trecho escolhido para a URL; null quando é o período inteiro. */
export function zoomOf(series: ApmSeries, { start, end }: RailSelection): ApmZoom | null {
  const last = series.points.length - 1
  if (last < 0 || (start === 0 && end === last)) return null
  return {
    from: isoMinute(Date.parse(series.points[start].at)),
    to: isoMinute(Date.parse(series.points[end].at) + stepMs(series))
  }
}

const KEY_STEP: Record<string, (count: number) => number> = {
  ArrowLeft: () => -1,
  ArrowDown: () => -1,
  ArrowRight: () => 1,
  ArrowUp: () => 1,
  PageDown: (count) => -Math.max(1, Math.round(count / 10)),
  PageUp: (count) => Math.max(1, Math.round(count / 10)),
  Home: (count) => -count,
  End: (count) => count
}

/** Anda uma das pontas pelo teclado, sem cruzar a outra; null: a tecla não é nossa. */
export function moveEdge(
  sel: RailSelection,
  edge: RailEdge,
  key: string,
  count: number
): RailSelection | null {
  const step = KEY_STEP[key]?.(count)
  if (step === undefined) return null
  const next = clamp(sel[edge] + step, count - 1)
  return edge === 'start'
    ? { start: Math.min(next, sel.end), end: sel.end }
    : { start: sel.start, end: Math.max(next, sel.start) }
}

/** Alturas em %. Ponto com movimento nunca some: tem pelo menos 4%. */
export function railHeights(points: TimelinePoint[]): number[] {
  const top = railTop(points)
  return points.map((p) => (p.rate > 0 ? Math.max(4, (p.rate / top) * 100) : 0))
}

/** O maior valor do período, que ocupa a altura toda. */
export const railTop = (points: TimelinePoint[]): number =>
  Math.max(0, ...points.map((p) => p.rate)) || 1

/** Os pedaços seguidos em que o servidor não mediu. */
export function gapsIn(points: TimelinePoint[]): RailSelection[] {
  const gaps: RailSelection[] = []
  points.forEach((p, i) => {
    if (p.minutes > 0) return
    const last = gaps.at(-1)
    if (last?.end === i - 1) last.end = i
    else gaps.push({ start: i, end: i })
  })
  return gaps
}

/** O começo e o fim de um pedaço, em texto. */
export function selectionLabel(series: ApmSeries, { start, end }: RailSelection): string {
  if (series.points.length === 0) return ''
  const to = isoMinute(Date.parse(series.points[end].at) + stepMs(series))
  return periodLabel(series.points[start].at, to)
}

/** A leitura do ponto apontado. */
export function pointReading(series: ApmSeries, index: number): string {
  const point = series.points[index]
  if (!point) return ''
  const when = selectionLabel(series, { start: index, end: index })
  if (point.minutes <= 0) return `${when}: sem medição`
  const failures =
    point.errors_5xx > 0 ? `, ${point.errors_5xx.toLocaleString('pt-BR')} com falha` : ''
  return `${when}: ${formatRate(point.rate)}${failures}`
}
