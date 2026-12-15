// Peças do estouro de "subiu de nível" em volta do avatar (LevelUpBurst):
// onde cada faísca cai, a forma e o movimento de cada uma e os anéis.
import type { LevelUpEffects, MilestoneKind } from './levels'

/** Tamanho do avatar da lista de membros, base das medidas do estouro. */
export const BASE_AVATAR = 32

export interface MiniMilestone {
  shape: string
  motion: string
  ms: number
  rings: number
  size: number
}

/**
 * Marco no avatar: as faíscas viram partículas no tema da faixa (moedas,
 * folhas, cristais…) com um movimento próprio, e alguns marcos ganham anéis
 * a mais. É a versão pequena da animação que quem subiu vê na tela inteira.
 */
export const MINI: Record<MilestoneKind, MiniMilestone> = {
  coins: { shape: 'level-shape-coin', motion: 'level-mini-fall', ms: 1500, rings: 0, size: 7 },
  shockwave: { shape: 'rotate-45', motion: 'level-spark', ms: 1000, rings: 3, size: 5 },
  vines: { shape: 'level-shape-leaf', motion: 'level-mini-swirl', ms: 1600, rings: 0, size: 7 },
  ripple: { shape: 'level-shape-bubble', motion: 'level-mini-rise', ms: 1600, rings: 3, size: 6 },
  crystals: {
    shape: 'level-shape-shard',
    motion: 'level-mini-implode',
    ms: 1400,
    rings: 0,
    size: 8
  },
  fire: { shape: 'level-shape-flame', motion: 'level-mini-rise', ms: 1300, rings: 1, size: 7 },
  prism: { shape: 'level-shape-beam', motion: 'level-mini-beam', ms: 1500, rings: 0, size: 3 },
  blackhole: {
    shape: 'rounded-full',
    motion: 'level-mini-implode-explode',
    ms: 1700,
    rings: 1,
    size: 4
  },
  constellation: {
    shape: 'level-shape-star',
    motion: 'level-mini-twinkle',
    ms: 1600,
    rings: 0,
    size: 8
  },
  legendary: { shape: 'level-shape-star', motion: 'level-spark', ms: 1200, rings: 2, size: 8 }
}

/** Formas que já trazem o próprio fundo (gradiente no CSS). */
const OWN_BACKGROUND = new Set([
  'level-shape-coin',
  'level-shape-leaf',
  'level-shape-shard',
  'level-shape-flame',
  'level-shape-beam',
  'level-shape-bubble'
])

export const SPECTRUM = ['#f87171', '#facc15', '#4ade80', '#60a5fa', '#c084fc']

/** A versão pequena do marco cruzado, se houver. */
export function miniFor(fx: Pick<LevelUpEffects, 'milestone'>): MiniMilestone | null {
  return fx.milestone ? MINI[fx.milestone.kind] : null
}

export interface BurstSpark {
  angle: number
  dist: number
  dx: number
  dy: number
  delay: number
  big: boolean
  color: string
}

/** Onde cada faísca vai: em leque à volta do avatar, `k` = escala do estouro. */
export function burstSparks(fx: Pick<LevelUpEffects, 'sparks' | 'colors'>, k: number): BurstSpark[] {
  const count = fx.sparks
  return Array.from({ length: count }, (_, i) => {
    const angle = (360 / count) * i + ((i * 37) % 13) - 6
    const dist = (22 + ((i * 53) % 14)) * k
    const rad = ((angle - 90) * Math.PI) / 180
    return {
      angle,
      dist,
      dx: Math.cos(rad) * dist,
      dy: Math.sin(rad) * dist,
      delay: (i % 4) * 40,
      big: i % 3 === 0,
      color: fx.colors[i % fx.colors.length]
    }
  })
}

export interface SparkPiece {
  className: string
  style: React.CSSProperties
}

/** Forma, tamanho, cor e movimento de uma faísca (`dot` = escala do ponto). */
export function sparkPiece(
  spark: BurstSpark,
  i: number,
  mini: MiniMilestone | null,
  dot: number,
  tierColor: string
): SparkPiece {
  const pieceSize = (mini ? mini.size : spark.big ? 5 : 3) * dot * (spark.big ? 1 : 0.75)
  const beam = mini?.motion === 'level-mini-beam'
  return {
    className: mini ? mini.shape : 'rotate-45 rounded-[1px]',
    style: {
      '--angle': `${spark.angle}deg`,
      '--dist': `${spark.dist}px`,
      '--dx': `${spark.dx}px`,
      '--dy': `${spark.dy}px`,
      '--fall': `${spark.dist * 1.2}px`,
      '--beam': SPECTRUM[i % SPECTRUM.length],
      width: pieceSize,
      height: beam ? spark.dist * 1.3 : pieceSize,
      background: mini && OWN_BACKGROUND.has(mini.shape) ? undefined : spark.color,
      boxShadow: beam ? undefined : `0 0 6px ${tierColor}`,
      animation: `${mini ? mini.motion : 'level-spark'} ${mini ? mini.ms : 1000}ms cubic-bezier(.15,.8,.3,1) ${200 + spark.delay}ms both`
    } as React.CSSProperties
  }
}

/** Anéis de choque do marco: cor e quando cada um sai. */
export function burstRings(
  fx: Pick<LevelUpEffects, 'milestone' | 'tier'>
): { color: string; delayMs: number }[] {
  const mini = miniFor(fx)
  if (!mini) return []
  const kind = fx.milestone?.kind
  const extra = kind === 'blackhole' ? 800 : 0
  return Array.from({ length: Math.max(1, mini.rings) }, (_, i) => ({
    color: kind === 'legendary' ? SPECTRUM[(i * 2) % SPECTRUM.length] : fx.tier.color,
    delayMs: 150 + i * 220 + extra
  }))
}
