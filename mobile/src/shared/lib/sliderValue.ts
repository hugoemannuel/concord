// As contas da régua (shared/ui/Slider). Puro.

export interface SliderRange {
  min: number
  max: number
  step: number
}

export const clampTo = (value: number, { min, max }: Pick<SliderRange, 'min' | 'max'>): number => Math.min(max, Math.max(min, value))

/** Onde o dedo está na régua → o valor mais perto, de passo em passo (as pontas sempre alcançam o mínimo e o máximo). */
export function valueAt(x: number, width: number, range: SliderRange): number {
  if (width <= 0) return range.min
  const raw = range.min + clampTo(x / width, { min: 0, max: 1 }) * (range.max - range.min)
  if (raw - range.min < range.step / 2) return range.min
  if (range.max - raw < range.step / 2) return range.max
  // O arredondamento tira o ruído de passo quebrado (0,1 + 0,2).
  return clampTo(Number((Math.round(raw / range.step) * range.step).toFixed(4)), range)
}

/** Quanto da régua está preenchido, de 0 a 1. */
export function fractionOf(value: number, { min, max }: Pick<SliderRange, 'min' | 'max'>): number {
  return max <= min ? 0 : clampTo((value - min) / (max - min), { min: 0, max: 1 })
}
