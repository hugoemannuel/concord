import type { ViewStyle } from 'react-native'
import { veil } from '../../../shared/theme/tokens'
import { cardLook, type CardBackground } from './cardLook'
import { prideStops } from './cardGradient'
import type { ProfileTheme } from './profileTheme'

// A miniatura de uma predefinição: só estilos do React Native (são dezenas numa grade, sem um canvas para cada).

const RING = 1

function fill(background: CardBackground, fallback: string): ViewStyle {
  if (background.kind === 'solid') return { backgroundColor: fallback }
  const { colors, positions } = background.kind === 'pride' ? prideStops(background.colors) : { colors: background.colors, positions: null }
  const stops = colors.map((c, i) => (positions ? `${c} ${Math.round(positions[i] * 1000) / 10}%` : c))
  return { backgroundColor: fallback, backgroundImage: `linear-gradient(${background.angle}deg, ${stops.join(', ')})` } as ViewStyle
}

/** O contorno (de fora) e o fundo (de dentro) da miniatura; o efeito vira só um ícone no canto. */
export function presetSwatch(theme: ProfileTheme): { outer: ViewStyle; inner: ViewStyle } {
  const look = cardLook(theme)
  const { border } = look
  const ring = border.colors.length > 1 ? { backgroundImage: `linear-gradient(135deg, ${border.colors.join(', ')})` } : { backgroundColor: border.colors[0] ?? veil(0.1) }
  return { outer: { padding: Math.max(RING, border.width), ...ring } as ViewStyle, inner: fill(look.background, look.backgroundColor) }
}
