import { requireOptionalNativeModule } from 'expo'
import Constants from 'expo-constants'
import { startActivityAsync, type IntentLauncherParams } from 'expo-intent-launcher'
import { Linking } from 'react-native'
import type { PhoneAccess, PhoneActivityPort } from './phoneActivity'
import type { GameEvent } from './phoneGames'
import type { PlayerState } from './phoneMusic'

// O único arquivo que fala com o módulo nativo (mobile/modules/phone-activity, ADR 0164) e com as telas do Android
// em que a pessoa libera cada acesso.

interface PhoneActivityNative {
  access: () => PhoneAccess
  gameEvents: (since: number, known: string[]) => Promise<GameEvent[]>
  nowPlaying: (players: string[]) => Promise<PlayerState[]>
  watchMusic: (players: string[]) => void
  stopMusic: () => void
  addListener: (event: 'onMusicChange', listener: () => void) => { remove: () => void }
}

const LISTENER = 'com.salinha.phoneactivity.MediaAccessService'

/** null se o APK instalado não tem o módulo. */
export function phoneActivityPort(): PhoneActivityPort | null {
  const native = requireOptionalNativeModule<PhoneActivityNative>('PhoneActivity')
  if (!native) return null
  return {
    access: () => native.access(),
    gameEvents: (since, known) => native.gameEvents(since, known),
    nowPlaying: (players) => native.nowPlaying(players),
    watchMusic: (players, onChange) => {
      const listener = native.addListener('onMusicChange', onChange)
      native.watchMusic(players)
      return () => {
        listener.remove()
        native.stopMusic()
      }
    }
  }
}

type Screen = [action: string, params?: IntentLauncherParams]

/** A primeira tela que o aparelho tiver; sem nenhuma, a da Salinha nos ajustes. */
async function openFirst(screens: Screen[]): Promise<void> {
  for (const [action, params] of screens) {
    try {
      await startActivityAsync(action, params)
      return
    } catch {
      // Este Android não tem essa tela: tenta a próxima.
    }
  }
  await Linking.openSettings()
}

const appPackage = (): string => Constants.expoConfig?.android?.package ?? 'com.salinha.app'

/** Onde se libera cada acesso: direto na Salinha, se o Android deixar; senão, na lista de apps. */
export function openPhoneAccess(kind: keyof PhoneAccess): Promise<void> {
  if (kind === 'games') return openFirst([['android.settings.USAGE_ACCESS_SETTINGS', { data: `package:${appPackage()}` }], ['android.settings.USAGE_ACCESS_SETTINGS']])
  const extra = { 'android.provider.extra.NOTIFICATION_LISTENER_COMPONENT_NAME': `${appPackage()}/${LISTENER}` }
  return openFirst([['android.settings.NOTIFICATION_LISTENER_DETAIL_SETTINGS', { extra }], ['android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS']])
}
