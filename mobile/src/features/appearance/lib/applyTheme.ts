import { reloadAppAsync } from 'expo'
import { setBackgroundColorAsync } from 'expo-system-ui'
import { Appearance } from 'react-native'
import { NATAL_THEME_ID, natalInUse, natalSeasonOpen, writeNatalPrefs } from '../../../shared/theme/natalSeason'
import { readSavedTheme, writeSavedTheme, type SavedTheme } from '../../../shared/theme/savedTheme'
import { colors } from '../../../shared/theme/tokens'
import type { CustomTheme } from './customThemes'
import { savedThemeFor } from './themeColors'
import { DEFAULT_THEME } from './themes'

/** A escolha guardada neste aparelho (o Natal nunca mexe nela). */
export const savedPreference = (): string => readSavedTheme()?.preference ?? DEFAULT_THEME

/** O tema em uso: o Natal, por cima da escolha guardada, ou ela. */
export const currentPreference = (): string => (natalInUse() ? NATAL_THEME_ID : savedPreference())

/** Teclado, avisos e seletores do Android acompanham o tema; "seguir o sistema" solta. */
export function paintNative(saved: SavedTheme | null): void {
  Appearance.setColorScheme(saved?.preference === 'system' ? 'unspecified' : (saved?.theme.scheme ?? 'dark'))
}

/** O que é do Android, ao abrir o app (o Natal é escuro, como o padrão). */
export function paintNativeNow(): void {
  paintNative(natalInUse() ? null : readSavedTheme())
  // O que aparece enquanto o app reinicia ou o teclado sobe: sem isto, um clarão branco no tema escuro.
  void setBackgroundColorAsync(colors.bgApp).catch(() => {})
}

/** Liga o Natal ou volta para o tema de antes, que continua guardado. Reinicia o app. */
export async function switchNatal(on: boolean): Promise<void> {
  writeNatalPrefs({ layer: on, chosen: on })
  paintNative(on ? null : readSavedTheme())
  await reloadAppAsync('Trocar o tema')
}

/** Grava a escolha e reinicia o app: as cores são lidas na abertura (ADR 0134). Escolher um tema desliga o Natal. */
export async function applyTheme(preference: string, customs: CustomTheme[]): Promise<void> {
  if (preference === NATAL_THEME_ID) return switchNatal(true)
  const next = savedThemeFor(preference, customs)
  if (!next) return
  writeSavedTheme(next)
  if (natalSeasonOpen()) writeNatalPrefs({ layer: false, chosen: false })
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
