// Tamanho da live no palco, escolhido por quem assiste: uma fração do espaço
// que ela teria (1 = o palco todo, como sempre foi). A live fica centrada e
// encolhe por igual nos dois lados, então a proporção do vídeo não muda. Puro,
// sem React.

export interface Point {
  x: number
  y: number
}

/** Menor que isso não dá para ver nem para pegar o canto de volta. */
export const STAGE_MIN = 0.3
/** Passo das setas do teclado. */
export const STAGE_STEP = 0.05

export const clampTo = (value: number, min: number, max: number): number =>
  Math.min(Math.max(min, max), Math.max(min, value))

/** Milésimos bastam (e o que fica guardado não vira 0.8999999999999999). */
const round = (value: number): number => Math.round(value * 1000) / 1000

/** Fração de verdade para a escolha guardada (null = nunca mexeu). */
export const stageScale = (preferred: number | null): number =>
  clampTo(preferred ?? 1, STAGE_MIN, 1)

/**
 * Tamanho depois de levar o canto de `from` até `to`, com a live centrada em
 * `center`: conta só o quanto o ponteiro andou na direção do canto.
 */
export function dragScale(start: number, center: Point, from: Point, to: Point): number {
  const ax = from.x - center.x
  const ay = from.y - center.y
  const length = ax * ax + ay * ay
  if (length === 0) return start
  const ratio = ((to.x - center.x) * ax + (to.y - center.y) * ay) / length
  return round(clampTo(start * ratio, STAGE_MIN, 1))
}

const GROW = new Set(['ArrowUp', 'ArrowRight'])
const SHRINK = new Set(['ArrowDown', 'ArrowLeft'])

/** Setas, Home e End num controle de tamanho. Outra tecla: null. */
export function sizeKeyStep(
  value: number,
  key: string,
  range: { min: number; max: number; step: number }
): number | null {
  if (GROW.has(key)) return clampTo(value + range.step, range.min, range.max)
  if (SHRINK.has(key)) return clampTo(value - range.step, range.min, range.max)
  if (key === 'Home') return range.min
  return key === 'End' ? range.max : null
}

export function stageKeyStep(value: number, key: string): number | null {
  const next = sizeKeyStep(value, key, { min: STAGE_MIN, max: 1, step: STAGE_STEP })
  return next === null ? null : round(next)
}

/** O que estava guardado; vazio ou estragado vale "nunca mexeu" (null). */
export function parseSize(raw: string | null): number | null {
  const value = Number(raw ?? '')
  return Number.isFinite(value) && value > 0 ? value : null
}
