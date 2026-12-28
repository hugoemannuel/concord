import Constants from 'expo-constants'
import { startActivityAsync } from 'expo-intent-launcher'
import { Linking } from 'react-native'

/** Abre a tela de notificações da Salinha nos ajustes do Android (som, vibração, bolinha); sem ela, os ajustes do app. */
export async function openAndroidNotificationSettings(): Promise<void> {
  try {
    const app = Constants.expoConfig?.android?.package
    if (!app) throw new Error('sem o nome do pacote')
    await startActivityAsync('android.settings.APP_NOTIFICATION_SETTINGS', { extra: { 'android.provider.extra.APP_PACKAGE': app } })
  } catch {
    await Linking.openSettings()
  }
}
