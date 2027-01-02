import { requireOptionalNativeModule } from 'expo'
import Constants from 'expo-constants'
import { startActivityAsync, type IntentLauncherParams } from 'expo-intent-launcher'
import { Linking } from 'react-native'
import type { PhoneActivityPort } from './phoneActivity'

// O único arquivo que fala com o módulo nativo (mobile/modules/phone-activity, ADR 0164) e com a tela do Android em
// que a pessoa libera o acesso.

/** null se o APK instalado não tem o módulo. */
export const phoneActivityPort = (): PhoneActivityPort | null => requireOptionalNativeModule<PhoneActivityPort>('PhoneActivity')

const USAGE_ACCESS = 'android.settings.USAGE_ACCESS_SETTINGS'

/** Onde se libera o "Acesso ao uso": direto na Salinha; senão, na lista de apps; sem nenhuma, nos ajustes do app. */
export async function openPhoneAccess(): Promise<void> {
  const own: IntentLauncherParams = { data: `package:${Constants.expoConfig?.android?.package ?? 'com.salinha.app'}` }
  for (const params of [own, undefined]) {
    try {
      await startActivityAsync(USAGE_ACCESS, params)
      return
    } catch {
      // Este Android não tem essa tela: tenta a próxima.
    }
  }
  await Linking.openSettings()
}
