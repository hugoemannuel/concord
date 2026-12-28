import { Linking } from 'react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { colors } from '../theme/tokens'

/**
 * Página da internet: abre numa aba por cima do app (com as contas que a pessoa já tem no navegador dela), e o
 * voltar cai na conversa. Aparelho sem navegador que faça isso: abre fora, como antes.
 */
export function openWeb(url: string): void {
  openBrowserAsync(url, { toolbarColor: colors.bgApp, showTitle: true }).catch(() => Linking.openURL(url)).catch(() => {})
}
