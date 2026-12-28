import type { ComponentProps } from 'react'
import type { Ionicons } from '@expo/vector-icons'

export type IconName = ComponentProps<typeof Ionicons>['name']

/** Ícone de cada efeito do perfil (fichas do editor e selo das predefinições). */
export const EFFECT_ICONS: Record<string, IconName> = {
  none: 'ban-outline',
  particles: 'ellipsis-horizontal',
  sparkles: 'sparkles',
  snow: 'snow',
  fire: 'flame',
  matrix: 'code-slash',
  glitch: 'pulse',
  storm: 'thunderstorm',
  galaxy: 'planet',
  aurora: 'color-wand',
  hearts: 'heart',
  confetti: 'color-filter',
  synthwave: 'grid',
  rain: 'rainy',
  fireflies: 'bulb',
  sakura: 'flower',
  leaves: 'leaf',
  bubbles: 'ellipse-outline',
  ocean: 'water',
  meteors: 'star',
  fog: 'reorder-four',
  sunbeams: 'sunny',
  lava: 'bonfire',
  money: 'cash',
  clouds: 'cloud',
  hexagons: 'cube-outline',
  pixels: 'apps',
  bunting: 'flag',
  fireworks: 'rocket'
}
