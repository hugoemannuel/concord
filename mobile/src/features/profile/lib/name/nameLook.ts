// Como cada efeito de nome é desenhado no Android, a partir do CSS do desktop (assets/nameStyle.css). Puro.
import type { NameStyle } from '../nameStyle'
import type { Stops, Window } from './nameInk'

export interface NameShadow {
  color: string
  /** Desfoque em dp. */
  blur: number
  /** Deslocamento para a direita e para baixo, em dp. */
  offset?: number
  /** Só para o lado (o contorno do Toon). */
  side?: number
}

/** Uma cópia do nome por baixo dele, deslocada (contorno, sombra 3D, brilho largo). */
export interface NameCopy {
  color: string
  x: number
  y: number
  shadow?: NameShadow
}

export type LettersEffect = 'pulse' | 'glitch' | 'wave' | 'sparkle' | 'typewriter'

export type NameLook =
  /** Texto parado: uma cor (sem cor = a de quem está em volta) ou degradê, com sombra e cópias por baixo. */
  | { kind: 'still'; color?: string; stops?: Stops; shadow?: NameShadow; copies?: NameCopy[] }
  /** Degradê que anda: uma cópia adiantada aparece e some por cima, a cada `beatMs`. */
  | { kind: 'flow'; stops: Stops; rest: Window; ahead: Window; beatMs: number }
  /** Degradê em pé, em fatias; `ahead` é a cópia que aparece e some (fogo). */
  | { kind: 'bands'; bands: Stops; ahead?: Stops; beatMs?: number; shadow: NameShadow }
  /** Uma cor só, com o nome (ou as letras dele) em movimento. */
  | { kind: 'letters'; effect: LettersEffect; color?: string }
  | { kind: 'glow'; color: string }

const RAINBOW: Stops = ['#ff4d4d', '#ffb84d', '#f2ff4d', '#4dff88', '#4dc3ff', '#b84dff', '#ff4d4d'].map((color, i) => [i / 6, color] as const)
const SHIMMER_BASE = '#c9cdfb'
const WHITE = '#ffffff'
/** Sombra "sem desfoque": o Android some com a de raio zero. */
const CRISP = 0.4

const three = (a: string, b: string, c: string): Stops => [
  [0, a],
  [0.5, b],
  [1, c]
]
/** Metade do degradê à mostra (background-size: 200%). */
const half = (from: number): Window => ({ from, span: 0.5 })
/** Fatias do fogo de cima para baixo: ponta vermelha, base amarela; a cópia é o contrário. */
const FIRE_UP: Stops = [
  [0, '#ff4a00'],
  [0.34, '#ff8a00'],
  [0.67, '#ffc52e']
]
const FIRE_DOWN: Stops = [
  [0, '#ffc52e'],
  [0.34, '#ff8a00'],
  [0.67, '#ff4a00']
]
const CHROME: Stops = [
  [0, '#f1f4f7'],
  [0.3, '#d3dae2'],
  [0.46, '#8b95a1'],
  [0.56, '#c3cbd4'],
  [0.7, '#e6eaef']
]

const outline = (y: number): NameCopy => ({ color: WHITE, x: -1, y, shadow: { color: WHITE, blur: CRISP, side: 2 } })

const LOOKS: Record<string, (a: string, b: string) => NameLook> = {
  solid: (a) => ({ kind: 'still', color: a }),
  gradient: (a, b) => ({
    kind: 'still',
    stops: [
      [0, a],
      [1, b]
    ]
  }),
  neon: (a) => ({ kind: 'still', color: WHITE, shadow: { color: a, blur: 5 }, copies: [{ color: a, x: 0, y: 0, shadow: { color: a, blur: 14 } }] }),
  toon: (a) => ({ kind: 'still', color: a, copies: [outline(-1), outline(1)] }),
  pop: (a) => ({ kind: 'still', color: WHITE, shadow: { color: a, blur: CRISP, offset: 2 } }),
  shadow3d: (a, b) => ({ kind: 'still', color: a, shadow: { color: b, blur: CRISP, offset: 1 }, copies: [{ color: b, x: 2, y: 2, shadow: { color: b, blur: CRISP, offset: 1 } }] }),
  rainbow: () => ({ kind: 'flow', stops: RAINBOW, rest: half(0), ahead: half(0.2), beatMs: 1500 }),
  flow: (a, b) => ({ kind: 'flow', stops: three(a, b, a), rest: half(0), ahead: half(0.5), beatMs: 1500 }),
  shimmer: (a = SHIMMER_BASE) => ({
    kind: 'flow',
    stops: [
      [0, a],
      [0.35, a],
      [0.5, WHITE],
      [0.65, a],
      [1, a]
    ],
    rest: { from: 0.6, span: 0.4 },
    ahead: { from: 0.3, span: 0.4 },
    beatMs: 1300
  }),
  fire: () => ({ kind: 'bands', bands: FIRE_UP, ahead: FIRE_DOWN, beatMs: 700, shadow: { color: 'rgba(255, 98, 0, 0.65)', blur: 4 } }),
  chrome: () => ({ kind: 'bands', bands: CHROME, shadow: { color: 'rgba(0, 0, 0, 0.55)', blur: CRISP, offset: 0.7 } }),
  pulse: (a) => ({ kind: 'letters', effect: 'pulse', color: a }),
  glow: (a) => ({ kind: 'glow', color: a }),
  glitch: (a) => ({ kind: 'letters', effect: 'glitch', color: a }),
  wave: (a) => ({ kind: 'letters', effect: 'wave', color: a }),
  sparkle: (a) => ({ kind: 'letters', effect: 'sparkle', color: a }),
  typewriter: (a) => ({ kind: 'letters', effect: 'typewriter', color: a })
}

/** O desenho de um estilo já resolvido (resolveNameStyle). */
export const nameLook = ({ effect, colors }: NameStyle): NameLook => (LOOKS[effect] ?? LOOKS.solid)(colors[0], colors[1])

/** As cores do cargo só entram quando o estilo da pessoa não tem cor nem efeito. */
export function withRoleColors(look: NameLook, roleColors: readonly string[] | undefined): NameLook {
  if (!roleColors?.length || look.kind !== 'still' || look.color || look.stops) return look
  if (roleColors.length === 1) return { kind: 'still', color: roleColors[0] }
  return { kind: 'still', stops: roleColors.map((color, i) => [i / (roleColors.length - 1), color] as const) }
}

const SHADOW_TO_THE_RIGHT = ['pop', 'shadow3d']

/** Espaço depois da última letra (em relação ao tamanho dela): fonte decorativa e sombra passam da largura do texto. */
export const nameEndRoom = ({ font, effect }: NameStyle): number => (font !== 'default' || SHADOW_TO_THE_RIGHT.includes(effect) ? 0.2 : 0)

export interface Band {
  /** Onde a fatia começa e a altura dela, em % do nome. */
  top: `${number}%`
  height: `${number}%`
  /** O texto inteiro dentro da fatia, para aparecer no lugar certo. */
  innerTop: `${number}%`
  innerHeight: `${number}%`
  color: string
}

const pct = (v: number): `${number}%` => `${Math.round(v * 1e4) / 100}%`

/** As fatias do degradê em pé, de cima para baixo. */
export function bandsOf(stops: Stops): Band[] {
  return stops.map(([start, color], i) => {
    const height = (stops[i + 1]?.[0] ?? 1) - start
    return { top: pct(start), height: pct(height), innerTop: pct(-start / height), innerHeight: pct(1 / height), color }
  })
}
