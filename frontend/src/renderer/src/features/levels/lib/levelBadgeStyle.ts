import type { CSSProperties } from 'react'
import { levelTier, LEGENDARY_TIER } from './levels'

/**
 * Visual do selo "Nv N": o degradê da faixa do nível (Bronze, Prata…) e, do
 * 100 em diante, o lendário. Vale em todo lugar onde o selo aparece (lista de
 * membros, cartão, ranking, prévia).
 */
export type LevelBadgeVariant = 'faixa' | 'lendario'

export interface LevelBadgeLook {
  variant: LevelBadgeVariant
  /** Classes do selo (cor do texto e animação). */
  className: string
  /** Fundo (degradê) e sombra. */
  style: CSSProperties
  /** Cor do brilho em volta quando a pessoa sobe de nível. */
  glow: string
  /** Cor do texto. */
  text: string
  /** O "Nv" fica mais apagado que o número. */
  dimLabel: boolean
}

export function levelBadgeStyle(level: number): LevelBadgeLook {
  const tier = levelTier(level)
  if (tier === LEGENDARY_TIER) {
    return {
      variant: 'lendario',
      className: 'level-legendary',
      style: { color: '#1a1022', boxShadow: `0 0 10px ${tier.accent}aa` },
      glow: tier.accent,
      text: '#1a1022',
      dimLabel: true
    }
  }
  return {
    variant: 'faixa',
    className: '',
    style: {
      color: '#0b0b0f',
      backgroundImage: `linear-gradient(135deg, ${tier.color}, ${tier.accent})`
    },
    glow: tier.color,
    text: '#0b0b0f',
    dimLabel: true
  }
}

/**
 * Sombra do selo: a do próprio visual mais o brilho na cor do selo enquanto
 * a pessoa sobe de nível. O lendário já brilha sempre.
 */
export function badgeShadow(look: LevelBadgeLook, celebrating: boolean): string | undefined {
  const glow = celebrating && look.variant !== 'lendario' ? `0 0 14px ${look.glow}` : undefined
  const parts = [look.style.boxShadow, glow].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : undefined
}
