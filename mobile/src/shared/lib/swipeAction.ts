// Arrastar e soltar para agir (responder, voltar, minimizar): quanto o conteúdo anda e quando vale.

/** Arrastar o conteúdo para a esquerda ou para a direita. */
export type SwipeSide = 'left' | 'right'
export type SwipeDirection = SwipeSide | 'down'

/** Daqui em diante (dp), soltar dispara a ação. */
export const PULL_TRIGGER = 56
/** O conteúdo nunca anda mais que isto. */
export const PULL_MAX = 80
/** Passado o ponto, o conteúdo anda só esta fração do dedo: dá para sentir que já vale. */
const RESISTANCE = 0.25
/** Um empurrão mais rápido que isto (dp por segundo) dispara antes do ponto, se já andou `FLING_MIN`. */
const FLING = 900
const FLING_MIN = 28

const signOf = (direction: SwipeDirection): 1 | -1 => {
  'worklet'
  return direction === 'left' ? -1 : 1
}

/** Quanto o conteúdo sai do lugar com o dedo em `moved`. */
export function pullOf(moved: number, direction: SwipeDirection): number {
  'worklet'
  const sign = signOf(direction)
  const distance = Math.max(0, moved * sign)
  const pulled = distance <= PULL_TRIGGER ? distance : PULL_TRIGGER + (distance - PULL_TRIGGER) * RESISTANCE
  return sign * Math.min(PULL_MAX, pulled)
}

/** Soltar agora dispara? Voltar com força é desistir. */
export function pullTriggers(moved: number, velocity: number, direction: SwipeDirection): boolean {
  'worklet'
  const sign = signOf(direction)
  const distance = moved * sign
  const speed = velocity * sign
  if (speed < -FLING) return false
  return distance >= PULL_TRIGGER || (distance >= FLING_MIN && speed > FLING)
}
