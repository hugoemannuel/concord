import { Linking } from 'react-native'
import { isSafeExternalUrl } from '../../../shared/lib/externalUrl'

/** Abre a página de pagamento no navegador do celular (só http e https). Sem navegador, o "Abrir de novo" continua na tela. */
export function openCheckout(url: string): void {
  if (isSafeExternalUrl(url)) void Linking.openURL(url).catch(() => {})
}
