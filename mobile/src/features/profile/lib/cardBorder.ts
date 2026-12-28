import type { ProfileTheme } from './profileTheme'

// A borda do cartão como no desktop (assets/profileTheme.css): cor ou anel de cores que gira, e o brilho do
// neon e do "Pulsar" em volta do cartão.

export interface RingColors {
  colors: string[]
  positions?: number[]
}

export interface BorderGlow {
  color: string
  /** O brilho de perto que o neon mantém aceso. */
  steady: boolean
  /** Opacidade do brilho largo parado; pulsando, vai dela até 0,9. */
  rest: number
  /** Duração de um pulso, em ms; null = parado. */
  pulseMs: number | null
}

export interface CardBorder {
  kind: 'none' | 'solid' | 'neon' | 'rainbow' | 'gradient'
  colors: string[]
  width: number
  /** As cores em volta do cartão, quando a borda é um anel que gira; null = cor única ou degradê reto. */
  ring: RingColors | null
  /** Duração de uma volta do anel, em ms; null = parado. */
  spinMs: number | null
  glow: BorderGlow | null
}

const RAINBOW_RING = ['#ff4d4d', '#ffb84d', '#f2ff4d', '#4dff88', '#4dc3ff', '#b84dff', '#ff4d4d']
/** Brilho do "Pulsar" quando a borda não tem cor própria (arco-íris). */
const GLOW_FALLBACK = '#c084fc'

const NO_BORDER: CardBorder = { kind: 'none', colors: [], width: 0, ring: null, spinMs: null, glow: null }

function ringOf(theme: ProfileTheme): RingColors | null {
  const [from, to] = theme.border_colors
  if (theme.border === 'rainbow') return { colors: RAINBOW_RING }
  if (theme.border_animation !== 'spin') return null
  if (theme.border === 'gradient') return { colors: [from, to, from] }
  return { colors: [from, from, '#ffffff', from], positions: [0, 0.6, 0.8, 1] }
}

function spinOf(theme: ProfileTheme): number | null {
  if (theme.border_animation === 'spin') return theme.border === 'rainbow' ? 1600 : 3000
  return theme.border === 'rainbow' && theme.border_animation !== 'static' ? 4000 : null
}

function glowOf(theme: ProfileTheme): BorderGlow | null {
  const neon = theme.border === 'neon'
  const pulse = theme.border_animation === 'pulse'
  if (!neon && !pulse) return null
  const still = theme.border_animation === 'static'
  return { color: theme.border_colors[0] ?? GLOW_FALLBACK, steady: neon, rest: neon && pulse ? 0.5 : 0.35, pulseMs: still ? null : pulse ? 1300 : 2400 }
}

export function cardBorder(theme: ProfileTheme): CardBorder {
  if (theme.border === 'none') return NO_BORDER
  return {
    kind: theme.border as CardBorder['kind'],
    colors: theme.border === 'rainbow' ? RAINBOW_RING : theme.border_colors,
    width: theme.border_width,
    ring: ringOf(theme),
    spinMs: spinOf(theme),
    glow: glowOf(theme)
  }
}
