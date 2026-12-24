import * as SecureStore from 'expo-secure-store'
import { Appearance } from 'react-native'

// O tema escolhido neste aparelho, já resolvido em cores. A leitura é síncrona porque os estilos são montados na
// importação dos arquivos. Quem escolhe e calcula é features/appearance (ADR 0134).

export interface ThemeColors {
  scheme: 'dark' | 'light'
  colors: Record<string, string>
}

export interface SavedTheme {
  /** 'system', um tema pronto ou "custom-<id>". */
  preference: string
  /** As cores; em "seguir o sistema", as do Claro (o Escuro é o padrão dos tokens). */
  theme: ThemeColors
}

const KEY = 'salinha.theme'

const isTheme = (v: unknown): v is SavedTheme => {
  const t = v as Partial<SavedTheme> | null
  return typeof t?.preference === 'string' && typeof t.theme?.colors === 'object' && t.theme.colors !== null
}

/** A escolha salva; sem nada (ou com lixo), null = o Escuro. Nunca lança: roda antes de tudo. */
export function readSavedTheme(): SavedTheme | null {
  try {
    const raw: unknown = JSON.parse(SecureStore.getItem(KEY) ?? 'null')
    return isTheme(raw) ? raw : null
  } catch {
    return null
  }
}

/** Grava para a próxima abertura; null volta ao padrão. */
export function writeSavedTheme(next: SavedTheme | null): void {
  SecureStore.setItem(KEY, JSON.stringify(next))
}

/** As cores que valem nesta abertura; null = o Escuro. */
export function savedTheme(): ThemeColors | null {
  const saved = readSavedTheme()
  if (!saved) return null
  if (saved.preference === 'system') return Appearance.getColorScheme() === 'light' ? saved.theme : null
  return saved.theme
}
