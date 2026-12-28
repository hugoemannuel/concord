import * as SecureStore from 'expo-secure-store'
import { Appearance } from 'react-native'

// O tema escolhido neste aparelho, já resolvido em cores. A leitura é síncrona porque os estilos são montados na
// importação dos arquivos. Quem escolhe e calcula é features/appearance (ADR 0134).

/** A arte atrás das conversas e das listas de um tema próprio com vidro, brilho, efeito ou imagem. */
export interface ThemeArtLook {
  color: string
  gradient?: string
  /** A imagem (caminho na API ou um arquivo do app), o desfoque e o véu por cima dela. */
  image?: { path?: string; asset?: number; blur: number; veil: string }
  glow?: { colors: string[]; opacity: number }
  /** O efeito animado, nos mesmos campos do cartão de perfil. */
  effect?: Record<string, string | number>
}

/** Um painel: a cor (translúcida quando há arte atrás) e o degradê. */
export interface ThemePanelFill {
  color: string
  gradient?: string
}

/** O que um tema próprio tem além das cores. */
export interface ThemeExtras {
  shape: { radius: number; density: string; font: string }
  chat: ThemePanelFill
  side: ThemePanelFill
  /** Degradês dos cartões e menus e dos botões de destaque. */
  surface?: string
  brand?: string
  art?: ThemeArtLook
}

export interface ThemeColors {
  scheme: 'dark' | 'light'
  colors: Record<string, string>
  /** Só nos temas próprios. */
  extras?: ThemeExtras
}

export interface SavedTheme {
  /** 'system', um tema pronto ou "custom-<id>". */
  preference: string
  /** As cores; em "seguir o sistema", as do Claro (o Escuro é o padrão dos tokens). */
  theme: ThemeColors
}

// Duas chaves: cada valor do SecureStore deve ficar abaixo de 2 KB.
const KEY = 'salinha.theme'
const EXTRAS_KEY = 'salinha.theme.extras'

const isTheme = (v: unknown): v is SavedTheme => {
  const t = v as Partial<SavedTheme> | null
  return typeof t?.preference === 'string' && typeof t.theme?.colors === 'object' && t.theme.colors !== null
}

const isExtras = (v: unknown): v is ThemeExtras => {
  const e = v as Partial<ThemeExtras> | null
  return typeof e?.shape?.radius === 'number' && typeof e.chat?.color === 'string' && typeof e.side?.color === 'string'
}

/** O valor guardado; null sem nada ou com lixo. Nunca lança: roda antes de tudo. */
function readJson(key: string): unknown {
  try {
    return JSON.parse(SecureStore.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** A escolha salva; sem nada (ou com lixo), null = o Escuro. */
export function readSavedTheme(): SavedTheme | null {
  const raw = readJson(KEY)
  if (!isTheme(raw)) return null
  const extras = readJson(EXTRAS_KEY)
  return isExtras(extras) ? { ...raw, theme: { ...raw.theme, extras } } : raw
}

/** Grava para a próxima abertura; null volta ao padrão. */
export function writeSavedTheme(next: SavedTheme | null): void {
  const { extras = null, ...theme } = next?.theme ?? {}
  SecureStore.setItem(KEY, JSON.stringify(next && { ...next, theme }))
  SecureStore.setItem(EXTRAS_KEY, JSON.stringify(extras))
}

/** As cores que valem nesta abertura; null = o Escuro. */
export function savedTheme(): ThemeColors | null {
  const saved = readSavedTheme()
  if (!saved) return null
  if (saved.preference === 'system') return Appearance.getColorScheme() === 'light' ? saved.theme : null
  return saved.theme
}
