// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/bannerFill.ts): mantenha os dois iguais.
// Cor livre e degradê próprio do banner (#787, ADR 0099): o CSS (só com hex
// validado), os modos do editor e as edições das paradas. Puro.

import { contrastRatio } from '../../../shared/lib/contrast'
import { hexToHsv, hsvToHex } from '../../../shared/lib/hsv'
import type { ServerArt } from '../api/serverProfile'
import { findPreset } from './artPresets'

export const MAX_FILL_COLORS = 4
export const MIN_GRADIENT_COLORS = 2
/** Para baixo: o ângulo de um degradê novo. */
export const DEFAULT_GRADIENT_ANGLE = 180

/** Atalhos de direção (0 = para cima), na ordem das setas do perfil. */
export const GRADIENT_ANGLES = [
  { angle: 0, label: 'Para cima' },
  { angle: 45, label: 'Para cima e à direita' },
  { angle: 90, label: 'Para a direita' },
  { angle: 135, label: 'Para baixo e à direita' },
  { angle: 180, label: 'Para baixo' },
  { angle: 225, label: 'Para baixo e à esquerda' },
  { angle: 270, label: 'Para a esquerda' },
  { angle: 315, label: 'Para cima e à esquerda' }
] as const

/** Só as cores e a direção: o que o banner e o fundo do servidor têm em comum. */
export interface Fill {
  colors?: string[]
  angle?: number
}

const HEX6 = /^#[0-9a-f]{6}$/i

const validAngle = (angle: number): boolean => Number.isInteger(angle) && angle >= 0 && angle <= 359

/** O CSS da cor livre; null se alguma cor não é `#rrggbb` (nada de fora entra no CSS). */
export function fillCss(colors: string[], angle: number): string | null {
  if (colors.length === 0 || colors.length > MAX_FILL_COLORS || !colors.every((c) => HEX6.test(c))) return null
  if (colors.length === 1) return `linear-gradient(${colors[0]}, ${colors[0]})`
  const deg = validAngle(angle) ? angle : DEFAULT_GRADIENT_ANGLE
  return `linear-gradient(${deg}deg, ${colors.join(', ')})`
}

export type FillMode = 'palette' | 'solid' | 'gradient'

/** Com imagem a cor própria não aparece: o editor fica fechado, como a paleta. */
export function fillMode(art: ServerArt): FillMode {
  const count = art.image ? 0 : (art.colors?.length ?? 0)
  if (count === 0) return 'palette'
  return count === 1 ? 'solid' : 'gradient'
}

/** Uma cor vizinha: matiz 40° adiante e um pouco mais escura (no cinza, só mais escura). */
function neighbour(hex: string): string {
  const { h, s, v } = hexToHsv(hex)
  return hsvToHex({ h: (h + 40) % 360, s, v: v * 0.7 })
}

const firstColor = (art: ServerArt): string => art.colors?.[0] ?? findPreset(art.preset).color

/** Cor única: parte da cor que já está no banner. Tira a imagem. */
export function startSolid(art: ServerArt): ServerArt {
  return { preset: art.preset, image: '', colors: [firstColor(art)], angle: 0 }
}

/** Degradê: o que já existe ou a cor atual com uma vizinha, para baixo. Tira a imagem. */
export function startGradient(art: ServerArt): ServerArt {
  if ((art.colors?.length ?? 0) >= MIN_GRADIENT_COLORS) return { ...art, image: '' }
  const first = firstColor(art)
  return { preset: art.preset, image: '', colors: [first, neighbour(first)], angle: DEFAULT_GRADIENT_ANGLE }
}

const colorsOf = (fill: Fill): string[] => fill.colors ?? []

export function setStop<T extends Fill>(fill: T, index: number, hex: string): T {
  return { ...fill, colors: colorsOf(fill).map((c, i) => (i === index ? hex : c)) }
}

export function addStop<T extends Fill>(fill: T): T {
  const colors = colorsOf(fill)
  if (colors.length === 0 || colors.length >= MAX_FILL_COLORS) return fill
  return { ...fill, colors: [...colors, neighbour(colors[colors.length - 1])] }
}

export function removeStop<T extends Fill>(fill: T, index: number): T {
  const colors = colorsOf(fill)
  if (colors.length <= MIN_GRADIENT_COLORS) return fill
  return { ...fill, colors: colors.filter((_, i) => i !== index) }
}

/** Ângulo inteiro em 0–359 (360 = 0, negativo dá a volta). */
export function withAngle<T extends Fill>(fill: T, angle: number): T {
  return { ...fill, angle: ((Math.round(angle) % 360) + 360) % 360 }
}

/** Mesmo banner, sem depender da ordem das chaves nem de `colors: []` × ausente. */
export function sameArt(a: ServerArt, b: ServerArt): boolean {
  const key = (art: ServerArt): string => {
    const colors = colorsOf(art)
    return JSON.stringify([art.preset, art.image, colors, colors.length > 1 ? (art.angle ?? 0) : 0])
  }
  return key(a) === key(b)
}

const worstRatio = (ink: string, colors: string[]): number => Math.min(...colors.map((c) => contrastRatio(ink, c)))

/** Tinta que lê melhor por cima das cores (a do pior ponto do degradê decide). */
export function fillInk(colors: string[]): 'light' | 'dark' {
  return worstRatio('#ffffff', colors) >= worstRatio('#000000', colors) ? 'light' : 'dark'
}
