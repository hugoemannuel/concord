// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/customLook.ts): mantenha os dois iguais.
// As cores que o servidor escolheu à mão, por cima de um fundo do app: o resto do
// tema (barra lateral, cartões, textos) acompanha a cor do fundo. O contraste fica
// com o gerador (appearance/lib/palette.ts). Puro.

import { isHexColor, mix } from '../../appearance/lib/colorMath'
import { schemeOf } from '../../appearance/lib/palette'
import type { Gradient, ThemeInput } from '../../appearance/lib/themeInput'
import type { ServerThemeCustom } from '../api/serverProfile'

/** As cores à mão já conferidas; '' e lista vazia = automático. */
export interface CustomColors {
  colors: string[]
  angle: number
  border: string
  text: string
}

const hexOrAuto = (value: string | undefined): string => (isHexColor(value) ? value.toLowerCase() : '')

/** Só `#rrggbb` passa: uma resposta estranha vira "automático" em vez de quebrar a tela. */
export function customColors(custom: ServerThemeCustom = {}): CustomColors {
  const { colors = [], angle = 0, border, text } = custom
  return { colors: colors.every(isHexColor) ? colors.map(hexOrAuto) : [], angle, border: hexOrAuto(border), text: hexOrAuto(text) }
}

export const hasCustomColors = ({ colors, border, text }: CustomColors): boolean => colors.length > 0 || border !== '' || text !== ''

/** Quanto a barra lateral escurece e o cartão clareia em relação ao fundo. */
const DEPTH = { dark: { sidebar: 0.22, card: 0.06 }, light: { sidebar: 0.04, card: 0.6 } }

function withBackground(base: ThemeInput, colors: string[], angle: number): ThemeInput {
  const [first] = colors
  const scheme = schemeOf(first)
  const depth = DEPTH[scheme]
  const sidebar = colors.map((c) => mix(c, '#000000', depth.sidebar))
  const gradient = (stops: string[]): Gradient | undefined =>
    stops.length > 1 ? { type: 'linear', angle, colors: stops.slice(1) } : undefined
  return {
    ...base,
    background: first,
    sidebar: sidebar[0],
    card: mix(first, '#ffffff', depth.card),
    text: scheme === schemeOf(base.background) ? base.text : mix(first, scheme === 'dark' ? '#ffffff' : '#000000', 0.9),
    border: '',
    // Brilho e vidro são do fundo pronto: deixariam a cor escolhida com outra cara.
    glow: '',
    glass: 0,
    gradients: { accent: base.gradients.accent, background: gradient(colors), sidebar: gradient(sidebar) }
  }
}

export function withCustomColors(base: ThemeInput, { colors, angle, border, text }: CustomColors): ThemeInput {
  const input = colors.length > 0 ? withBackground(base, colors, angle) : base
  return { ...input, border: border || input.border, text: text || input.text }
}
