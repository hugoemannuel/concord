// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/colorModes.ts): mantenha os dois iguais.
// "Automática" ou escolhida: as trocas de cada cor do fundo feito à mão. Ao sair do
// automático, o seletor abre na cor que a pessoa já está vendo. Puro.

import { flatten } from '../../appearance/lib/colorMath'
import { buildPalette } from '../../appearance/lib/palette'
import { PRESET_SEEDS } from '../../appearance/lib/presetSeeds'
import type { ServerTheme } from '../api/serverProfile'
import { startGradient } from './bannerFill'
import { serverThemeInput } from './serverThemeInput'
import { withCustom } from './themeCustom'

export type BackgroundMode = 'auto' | 'solid' | 'gradient'
export type DetailField = 'border' | 'text'

/** As cores que o fundo mostra agora, sempre cheias (`#rrggbb`). */
export function colorsInUse(theme: ServerTheme): Record<DetailField | 'background', string> {
  const input = serverThemeInput(theme) ?? PRESET_SEEDS['escuro']
  const { tokens } = buildPalette(input)
  return {
    background: input.background,
    border: flatten(tokens['border-strong'], input.background),
    text: tokens['text-normal']
  }
}

export function backgroundMode(theme: ServerTheme): BackgroundMode {
  const count = theme.custom?.colors?.length ?? 0
  if (count === 0) return 'auto'
  return count === 1 ? 'solid' : 'gradient'
}

/** Cor única e degradê partem da primeira cor escolhida ou da que está à vista. */
export function withBackgroundMode(theme: ServerTheme, mode: BackgroundMode): ServerTheme {
  if (mode === 'auto') return withCustom(theme, { colors: undefined, angle: undefined })
  const { colors = [colorsInUse(theme).background], angle } = theme.custom ?? {}
  if (mode === 'solid') return withCustom(theme, { colors: [colors[0]], angle: undefined })
  const next = startGradient({ preset: '', image: '', colors, angle })
  return withCustom(theme, { colors: next.colors, angle: next.angle })
}

export function withDetailMode(theme: ServerTheme, field: DetailField, mode: 'auto' | 'custom'): ServerTheme {
  if (mode === 'auto') return withCustom(theme, { [field]: undefined })
  return withCustom(theme, { [field]: theme.custom?.[field] || colorsInUse(theme)[field] })
}
