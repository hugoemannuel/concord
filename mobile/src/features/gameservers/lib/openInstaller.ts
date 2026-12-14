import { Linking } from 'react-native'

/** Abre o link do instalador fora do app (o navegador baixa o arquivo), como os outros links do app. */
export function openInstaller(url: string): void {
  void Linking.openURL(url).catch(() => {})
}
