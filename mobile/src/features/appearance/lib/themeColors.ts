import type { SavedTheme, ThemeColors } from '../../../shared/theme/savedTheme'
import { darkColors, type ColorName, type Colors } from '../../../shared/theme/tokens'
import { customThemeKey, type CustomTheme } from './customThemes'
import { buildPalette } from './palette'
import { PRESET_COLORS } from './presetColors'
import type { ThemeInput } from './themeInput'
import { isThemeId, THEMES, type ThemeId } from './themes'

// Do tema (pronto ou próprio) às cores dos tokens do app. Puro.

const NAMES = Object.keys(darkColors) as ColorName[]
const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

export function presetTheme(id: ThemeId): ThemeColors {
  const scheme = THEMES.find((t) => t.id === id)?.scheme ?? 'dark'
  return { scheme, colors: id === 'escuro' ? { ...darkColors } : { ...PRESET_COLORS[id], white: darkColors.white } }
}

/** O tema próprio só com as cores: no app os painéis são opacos, sem degradê, vidro, efeito nem imagem. */
export function inputTheme(input: ThemeInput): ThemeColors {
  const { scheme, tokens } = buildPalette({ ...input, gradients: {}, glass: 0, glow: '', effect: 'none', image: '' })
  const values = tokens as Record<string, string>
  const colors = Object.fromEntries(NAMES.map((name) => [name, values[kebab(name)] ?? darkColors[name]])) as Colors
  return { scheme, colors }
}

/** O que gravar para uma escolha; null = o tema próprio não existe mais. */
export function savedThemeFor(preference: string, customs: CustomTheme[]): SavedTheme | null {
  if (preference === 'system') return { preference, theme: presetTheme('claro') }
  if (isThemeId(preference)) return { preference, theme: presetTheme(preference) }
  const custom = customs.find((t) => customThemeKey(t.id) === preference)
  return custom ? { preference, theme: inputTheme(custom) } : null
}
