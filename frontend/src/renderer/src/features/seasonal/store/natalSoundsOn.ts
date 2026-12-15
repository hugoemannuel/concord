import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'
import { useNatalPrefsStore } from './natalPrefsStore'

/** Os sons natalinos valem agora: tema de Natal em vigor e "Sons de Natal" ligado. */
export function natalSoundsOn(): boolean {
  return useThemeStore.getState().theme === NATAL_THEME_ID && useNatalPrefsStore.getState().sounds
}
