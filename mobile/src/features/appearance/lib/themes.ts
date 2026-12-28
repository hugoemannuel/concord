// Adaptado do desktop (settings/lib/themes.ts): os temas prontos e a preferência. O Natal é à parte: uma camada por cima da escolha (shared/theme/natalSeason).

export type ThemeId =
  | 'escuro'
  | 'claro'
  | 'amoled'
  | 'midnight'
  | 'forest'
  | 'sunset'
  | 'neon'
  | 'high-contrast'

/** Tema próprio da pessoa (features/appearance): data-theme="custom-<id>". */
export type CustomThemeKey = `custom-${string}`

/** O tema que vai no data-theme: um pronto ou um próprio. */
export type AppliedTheme = ThemeId | CustomThemeKey

/** O que o usuário escolhe: um tema ou seguir o claro/escuro do sistema. */
export type ThemePreference = AppliedTheme | 'system'

export interface ThemeInfo {
  id: ThemeId
  label: string
  description: string
  scheme: 'dark' | 'light'
}

export const DEFAULT_THEME: ThemeId = 'escuro'

export const THEMES: readonly ThemeInfo[] = [
  {
    id: 'escuro',
    label: 'Escuro',
    description: 'Cinza grafite com destaque azul, o padrão.',
    scheme: 'dark'
  },
  {
    id: 'claro',
    label: 'Claro',
    description: 'Fundo branco com destaque azul.',
    scheme: 'light'
  },
  {
    id: 'amoled',
    label: 'Preto AMOLED',
    description: 'Preto quase puro.',
    scheme: 'dark'
  },
  { id: 'midnight', label: 'Meia-noite', description: 'Azul-marinho escuro.', scheme: 'dark' },
  { id: 'forest', label: 'Floresta', description: 'Verdes escuros de mata.', scheme: 'dark' },
  { id: 'sunset', label: 'Pôr do sol', description: 'Marrons e laranjas quentes.', scheme: 'dark' },
  { id: 'neon', label: 'Roxo neon', description: 'Roxo profundo.', scheme: 'dark' },
  {
    id: 'high-contrast',
    label: 'Alto contraste',
    description: 'Preto e branco puros, bordas fortes.',
    scheme: 'dark'
  }
]

const THEME_IDS = new Set<string>(THEMES.map((t) => t.id))

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.has(value)
}

const CUSTOM_KEY = /^custom-[a-z0-9]{1,24}$/

export function isCustomThemeKey(value: unknown): value is CustomThemeKey {
  return typeof value === 'string' && CUSTOM_KEY.test(value)
}
