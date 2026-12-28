/** Soltar a folha abaixo desta fração da altura dela fecha. */
const CLOSE_FRACTION = 0.3
/** Um empurrão para baixo mais rápido que isto (dp por segundo) fecha de qualquer ponto. */
const FLING = 900

/** Ao soltar a alça: a folha fecha (arrastou o bastante ou empurrou com força) ou volta para o lugar? */
export function dragCloses(moved: number, velocity: number, height: number): boolean {
  'worklet'
  if (moved <= 0) return false
  return velocity > FLING || (velocity >= 0 && moved > height * CLOSE_FRACTION)
}
