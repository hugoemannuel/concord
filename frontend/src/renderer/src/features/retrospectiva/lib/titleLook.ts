/** Cores e arte de cada título: o desenho da tela e o do cartão usam as mesmas. */
export interface TitleLook {
  /** A parede. */
  wall: string
  /** O facho da luminária. */
  light: string
  /** O texto fora do facho. */
  onWall: string
  /** A arte do bicho (assets/retrospectiva). */
  art: string
}

const files = import.meta.glob('../../../assets/retrospectiva/*.webp', {
  eager: true,
  query: '?no-inline',
  import: 'default'
}) as Record<string, string>

const artOf = (key: string): string => files[`../../../assets/retrospectiva/${key}.webp`] ?? ''

const NIGHT = '#1b0a4f'
const CREAM = '#fff4dc'
const YELLOW = '#ffd56b'
const CORAL = '#ff6b57'
const LILAC = '#e6dbff'

const COLORS: Record<string, [wall: string, light: string, onWall: string]> = {
  coruja: [NIGHT, YELLOW, LILAC],
  galo: ['#ff8f4d', YELLOW, NIGHT],
  raposa: ['#3f1fb3', YELLOW, CREAM],
  caracol: ['#0f6a5e', YELLOW, CREAM],
  tagarela: [YELLOW, LILAC, NIGHT],
  polvo: [CORAL, '#ffe3b0', NIGHT],
  caramelo: ['#2456c7', YELLOW, CREAM],
  capivara: ['#1f7f56', '#e2f3a6', CREAM],
  novato: ['#7a4df5', '#d3c1ff', CREAM],
  casa: [CORAL, YELLOW, NIGHT]
}

/** Título que este app não conhece (mais novo no servidor) usa o de todos. */
const FALLBACK = 'casa'

export function titleLook(key: string): TitleLook {
  const known = key in COLORS ? key : FALLBACK
  const [wall, light, onWall] = COLORS[known]
  return { wall, light, onWall, art: artOf(known) }
}
