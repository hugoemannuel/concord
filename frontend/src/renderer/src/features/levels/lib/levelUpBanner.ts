// Textos e brilho da faixa de "subiu de nível" (LevelUpBanner).
import type { LevelUpEffects } from './levels'

export interface BannerCelebration {
  level: number
  /** A celebração é sua. */
  own: boolean
  /** Nome de quem é, quando é a de outra pessoa. */
  name?: string
}

/** Título da faixa: a sua subida ou a de outra pessoa, com ou sem marco. */
export function levelUpHeadline(
  celebration: BannerCelebration,
  milestone: LevelUpEffects['milestone']
): string {
  if (celebration.own) {
    return milestone ? `Marco ${milestone.level} alcançado!` : 'Você subiu de nível!'
  }
  const who = celebration.name ?? 'Essa pessoa'
  return milestone
    ? `${who} chegou ao marco ${milestone.level}`
    : `${who} está no nível ${celebration.level}`
}

/** Brilho da faixa: maior e mais forte a cada nível. */
export function bannerShadow(fx: Pick<LevelUpEffects, 'glow' | 'tier'>): string {
  const glowPx = Math.round(18 + 42 * fx.glow)
  const glowAlpha = Math.round(0x40 + 0x80 * Math.min(1, fx.glow))
    .toString(16)
    .padStart(2, '0')
  return `0 0 ${glowPx}px ${fx.tier.color}${glowAlpha}`
}

/** Um papelzinho do confete que sai da faixa. */
export interface ConfettiPiece {
  dx: number
  dy: number
  rot: number
  wide: boolean
  color: string
  delay: number
}

/**
 * Confete da faixa: leque para cima e para os lados; depois cai (keyframe
 * level-confetti). O alcance cresce com o nível (fx.radius: ~90 px no 1,
 * ~280 no 100).
 */
export function bannerConfetti(
  fx: Pick<LevelUpEffects, 'confetti' | 'radius' | 'power' | 'colors'>
): ConfettiPiece[] {
  return Array.from({ length: fx.confetti }, (_, i) => {
    const angle = ((-170 + (160 / Math.max(1, fx.confetti - 1)) * i) * Math.PI) / 180
    const reach = fx.radius * (0.6 + ((i * 37) % 40) / 100)
    return {
      dx: Math.cos(angle) * reach,
      dy: Math.sin(angle) * (20 + ((i * 29) % 40)) * (0.6 + fx.power * 0.6),
      rot: (i % 2 === 0 ? 1 : -1) * (300 + ((i * 53) % 360)),
      wide: i % 3 === 0,
      color: fx.colors[i % fx.colors.length],
      delay: 250 + (i % 5) * 35
    }
  })
}
