import { LEGENDARY_TIER, levelTier } from './levels'

/**
 * Visual do selo "Nv N" (porte do levelBadgeStyle do desktop): o degradê da faixa do nível (Bronze,
 * Prata...) e, do 100 em diante, o lendário. No app o degradê vai em `colors`.
 */
export type LevelBadgeVariant = 'faixa' | 'lendario'

export interface LevelBadgeLook {
  variant: LevelBadgeVariant
  /** Cores do degradê do fundo, na diagonal (135 graus). */
  colors: string[]
  text: string
  /** O "Nv" fica mais apagado que o número. */
  dimLabel: boolean
}

export function levelBadgeStyle(level: number): LevelBadgeLook {
  const tier = levelTier(level)
  if (tier === LEGENDARY_TIER) {
    return { variant: 'lendario', colors: [tier.color, tier.accent], text: '#1a1022', dimLabel: true }
  }
  return { variant: 'faixa', colors: [tier.color, tier.accent], text: '#0b0b0f', dimLabel: true }
}

/**
 * O fundo do selo como degradê CSS do próprio View (backgroundImage do RN): sem canvas nem medida, então
 * uma lista com 100 selos (Rank global) não cria 100 superfícies nativas. Degradê na diagonal (135 graus).
 */
export function badgeBackground(look: Pick<LevelBadgeLook, 'colors'>): string {
  return `linear-gradient(135deg, ${look.colors.join(', ')})`
}
