import { router } from 'expo-router'
import { Linking } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { pluginIdFromLink, pluginPath } from '../../plugins/lib/pluginLink'
import { addBotPath, botIdFromLink } from './addBotLink'

/** Link de uma mensagem (já conferido por safeHref): os de bot e de plugin abrem aqui; o resto, no navegador. */
export function openLink(href: string): void {
  const botId = botIdFromLink(href, API_BASE_URL)
  const pluginId = pluginIdFromLink(href, API_BASE_URL)
  if (botId) router.push(addBotPath(botId))
  else if (pluginId) router.push(pluginPath(pluginId))
  else void Linking.openURL(href).catch(() => {})
}
