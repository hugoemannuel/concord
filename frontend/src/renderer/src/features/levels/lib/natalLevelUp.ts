// Subida de nível com o tema de Natal em vigor (ADR 0101): a subida comum
// troca as cores e as formas do confete e das faíscas por enfeites de Natal.
// Marcos (10, 20…) e níveis com cena própria (13, 14, 22, 24) ficam como
// estão. Som, duração e quantidades não mudam. Fora do tema, nada muda.
import { levelUpEffects, type LevelUpEffects } from './levels'
import { sparkPiece, type BurstSpark, type SparkPiece } from './levelUpBurst'
import { screenSceneFor } from './screenScene'

export type LevelUpSeason = 'natal' | null

export interface SeasonalLevelUpEffects extends LevelUpEffects {
  /** A subida comum está com a cara do Natal. */
  seasonal: LevelUpSeason
}

const RED = '#e0393e'
const GREEN = '#2f9e5b'
const GOLD = '#f6c945'
const SNOW = '#ffffff'

/** Paleta natalina: vermelho, verde, dourado e branco. */
export const NATAL_LEVEL_COLORS = [RED, GREEN, GOLD, SNOW]

/** Os efeitos da subida, com o toque de Natal quando ele vale. */
export function seasonalLevelUpEffects(
  level: number,
  previous: number,
  natal: boolean
): SeasonalLevelUpEffects {
  const fx = levelUpEffects(level, previous)
  if (!natal || fx.milestone || screenSceneFor(level, previous)) return { ...fx, seasonal: null }
  return { ...fx, colors: NATAL_LEVEL_COLORS, seasonal: 'natal' }
}

export type NatalShape =
  | 'natal-shape-flake'
  | 'natal-shape-star'
  | 'natal-shape-gift'
  | 'natal-shape-bauble'

export interface NatalPiece {
  shape: NatalShape
  color: string
  /** Lado, em px. */
  size: number
}

const CONFETTI: NatalShape[] = [
  'natal-shape-flake',
  'natal-shape-star',
  'natal-shape-gift',
  'natal-shape-bauble'
]

/** Floco é neve, estrela é dourada; presente e bolinha revezam as cores. */
function pieceColor(shape: NatalShape, round: number): string {
  if (shape === 'natal-shape-flake') return SNOW
  if (shape === 'natal-shape-star') return GOLD
  if (shape === 'natal-shape-gift') return round % 2 === 0 ? RED : GREEN
  return [GREEN, RED, GOLD][round % 3]
}

const CONFETTI_SIZE: Record<NatalShape, number> = {
  'natal-shape-flake': 14,
  'natal-shape-star': 14,
  'natal-shape-gift': 10,
  'natal-shape-bauble': 10
}

/** O papel `i` do confete da faixa vira um enfeite. */
export function natalConfettiPiece(i: number): NatalPiece {
  const shape = CONFETTI[i % CONFETTI.length]
  return { shape, color: pieceColor(shape, Math.floor(i / CONFETTI.length)), size: CONFETTI_SIZE[shape] }
}

/**
 * A faísca `i` em volta do avatar vira estrela (dourada, às vezes branca) ou
 * floco, com o mesmo movimento da faísca comum. `dot` = escala do ponto.
 */
export function natalSparkPiece(spark: BurstSpark, i: number, dot: number): SparkPiece {
  const base = sparkPiece(spark, i, null, dot, GOLD)
  const star = i % 2 === 0
  const size = (spark.big ? 10 : 7) * dot
  return {
    className: star ? 'natal-shape-star' : 'natal-shape-flake',
    style: {
      ...base.style,
      '--natal-c': star && i % 6 !== 0 ? GOLD : SNOW,
      width: size,
      height: size,
      background: undefined,
      boxShadow: undefined
    } as React.CSSProperties
  }
}

/** Bolinha `i` da órbita (40+): vermelho, verde e dourado, como um pisca-pisca. */
export function natalOrbitColor(i: number): string {
  return [RED, GREEN, GOLD][i % 3]
}
