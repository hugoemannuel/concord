// A miniatura da transmissão: até onde ela vai com o dedo e quando sair pela lateral é parar de assistir. As posições são
// quanto ela andou a partir do canto em que nasce.

export const MINI = { width: 176, height: 99, right: 12, bottom: 140 } as const

export interface MiniArea {
  width: number
  height: number
  /** O que a barra de status e a de gestos ocupam. */
  top: number
  bottom: number
}

interface Spot {
  x: number
  y: number
}

/** O respiro até as bordas. */
const MARGIN = 12
/** Empurrada assim (dp por segundo) com um pedaço já para fora, sai. */
const FLING = 900
const FLING_MIN = 24

const clamp = (value: number, min: number, max: number): number => {
  'worklet'
  return Math.max(min, Math.min(max, value))
}

const limits = (area: MiniArea) => {
  'worklet'
  return {
    minX: -(area.width - MINI.width - MINI.right - MARGIN),
    maxX: 0,
    minY: -(area.height - MINI.height - MINI.bottom - area.top - MARGIN),
    maxY: MINI.bottom - area.bottom - MARGIN
  }
}

/** Por que lado ela está saindo: metade para fora, ou empurrada já passando da borda. */
export function miniLeaving(at: Spot, velocityX: number, area: MiniArea): 'left' | 'right' | null {
  'worklet'
  const { minX, maxX } = limits(area)
  const out = at.x > maxX ? at.x - maxX : at.x < minX ? at.x - minX : 0
  const side = out > 0 ? 1 : -1
  const gone = Math.abs(out) - MINI.right > MINI.width / 2 || (Math.abs(out) > FLING_MIN && velocityX * side > FLING)
  if (!gone) return null
  return side > 0 ? 'right' : 'left'
}

/** Soltou dentro da tela: fica onde está, sem pedaço para fora. */
export function miniRest(at: Spot, area: MiniArea): Spot {
  'worklet'
  const { minX, maxX, minY, maxY } = limits(area)
  return { x: clamp(at.x, minX, maxX), y: clamp(at.y, minY, maxY) }
}
