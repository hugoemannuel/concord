import type { SavedTheme, ThemeColors } from '../../../shared/theme/savedTheme'
import { darkColors, type ColorName, type Colors } from '../../../shared/theme/tokens'
import { customThemeKey, type CustomTheme } from './customThemes'
import { buildPalette, type Palette } from './palette'
import { PRESET_COLORS } from './presetColors'
import { themeExtrasOf } from './themeExtras'
import type { ThemeInput } from './themeInput'
import { isThemeId, THEMES, type ThemeId } from './themes'

// Do tema (pronto ou próprio) às cores dos tokens do app. Puro.

const NAMES = Object.keys(darkColors) as ColorName[]
const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

export function presetTheme(id: ThemeId): ThemeColors {
  const scheme = THEMES.find((t) => t.id === id)?.scheme ?? 'dark'
  return { scheme, colors: id === 'escuro' ? { ...darkColors } : { ...PRESET_COLORS[id], white: darkColors.white } }
}

/** O tema próprio com a paleta já calculada: as cores, com os painéis opacos (telas e folhas), e o resto em `extras`. */
export function paletteTheme(input: ThemeInput, palette: Palette): ThemeColors {
  const values: Record<string, string> = { ...palette.tokens, ...palette.opaque?.tokens }
  const colors = Object.fromEntries(NAMES.map((name) => [name, values[kebab(name)] ?? darkColors[name]])) as Colors
  return { scheme: palette.scheme, colors, extras: themeExtrasOf(input, palette) }
}

export const inputTheme = (input: ThemeInput): ThemeColors => paletteTheme(input, buildPalette(input))

/** O que gravar para uma escolha; null = o tema próprio não existe mais. */
export function savedThemeFor(preference: string, customs: CustomTheme[]): SavedTheme | null {
  if (preference === 'system') return { preference, theme: presetTheme('claro') }
  if (isThemeId(preference)) return { preference, theme: presetTheme(preference) }
  const custom = customs.find((t) => customThemeKey(t.id) === preference)
  return custom ? { preference, theme: inputTheme(custom) } : null
}
