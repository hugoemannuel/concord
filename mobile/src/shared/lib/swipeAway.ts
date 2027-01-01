// Jogar um aviso para fora da tela, e o que sobra dentro dela: as contas.

/** Para que lados o aviso sai: os dois lados e a borda em que ele fica. */
export type AwayEdge = 'up' | 'down'

interface Release {
  x: number
  y: number
  velocityX: number
  velocityY: number
}

/** Passando disto (dp), soltar tira o aviso. */
const AWAY = 72
/** Para a borda ele está perto: basta menos. */
const AWAY_EDGE = 32
/** Um empurrão (dp por segundo) tira antes do ponto, se já andou `FLING_MIN`. */
const FLING = 700
const FLING_MIN = 16
/** Para o lado contrário da borda, o aviso quase não sai do lugar. */
const RESISTANCE = 0.15

const towardEdge = (y: number, edge: AwayEdge): number => {
  'worklet'
  return edge === 'down' ? y : -y
}

/** Onde o aviso fica com o dedo nele. */
export function awayOffset(moved: { x: number; y: number }, edge: AwayEdge): { x: number; y: number } {
  'worklet'
  const free = towardEdge(moved.y, edge) > 0
  return { x: moved.x, y: free ? moved.y : moved.y * RESISTANCE }
}

const leaves = (moved: number, velocity: number, limit: number): boolean => {
  'worklet'
  if (moved <= 0 || velocity < -FLING) return false
  return moved > limit || (moved > FLING_MIN && velocity > FLING)
}

export type AwayEnd = 'left' | 'right' | AwayEdge | 'stay'

/** Soltou: por onde o aviso sai, ou se volta para o lugar. */
export function awayEnd(r: Release, edge: AwayEdge): AwayEnd {
  'worklet'
  if (Math.abs(r.x) > Math.abs(r.y)) {
    const sign = r.x > 0 ? 1 : -1
    if (!leaves(r.x * sign, r.velocityX * sign, AWAY)) return 'stay'
    return sign > 0 ? 'right' : 'left'
  }
  return leaves(towardEdge(r.y, edge), towardEdge(r.velocityY, edge), AWAY_EDGE) ? edge : 'stay'
}
