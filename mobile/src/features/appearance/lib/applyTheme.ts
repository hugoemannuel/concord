import { reloadAppAsync } from 'expo'
import { Appearance } from 'react-native'
import { readSavedTheme, writeSavedTheme, type SavedTheme } from '../../../shared/theme/savedTheme'
import type { CustomTheme } from './customThemes'
import { savedThemeFor } from './themeColors'
import { DEFAULT_THEME } from './themes'

/** A escolha deste aparelho. */
export const currentPreference = (): string => readSavedTheme()?.preference ?? DEFAULT_THEME

/** Teclado, avisos e seletores do Android acompanham o tema; "seguir o sistema" solta. */
export function paintNative(saved: SavedTheme | null): void {
  Appearance.setColorScheme(saved?.preference === 'system' ? 'unspecified' : (saved?.theme.scheme ?? 'dark'))
}

/** Grava a escolha e reinicia o app: as cores são lidas na abertura (ADR 0134). */
export async function applyTheme(preference: string, customs: CustomTheme[]): Promise<void> {
  const next = savedThemeFor(preference, customs)
  if (!next) return
  writeSavedTheme(next)
  paintNative(next)
  await reloadAppAsync('Trocar o tema')
}

/** O tema próprio em uso mudou (ou sumiu) em outro aparelho: vale na próxima abertura. */
export function refreshSavedTheme(customs: CustomTheme[]): void {
  const saved = readSavedTheme()
  if (!saved?.preference.startsWith('custom-')) return
  const next = savedThemeFor(saved.preference, customs)
  if (JSON.stringify(next) !== JSON.stringify(saved)) writeSavedTheme(next)
}
