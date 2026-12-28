import { router } from 'expo-router'
import { Linking } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { guestTokenFromUrl } from '../../guests/lib/guestLink'
import { addBotPath, botIdFromLink } from './addBotLink'

/** Link de uma mensagem (já conferido por safeHref): o de adicionar bot e o de visitante de call abrem aqui; o resto, no navegador. */
export function openLink(href: string): void {
  const botId = botIdFromLink(href, API_BASE_URL)
  const guestToken = guestTokenFromUrl(href, [new URL(API_BASE_URL).origin])
  if (botId) router.push(addBotPath(botId))
  else if (guestToken) router.push(`/visitante/${guestToken}` as never)
  else void Linking.openURL(href).catch(() => {})
}
