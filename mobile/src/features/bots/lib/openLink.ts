import { router } from 'expo-router'
import { Linking } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { guestTokenFromUrl } from '../../guests/lib/guestLink'
import { isNameVoteLink } from '../../namevote/lib/inviteLink'
import { openNameVote } from '../../namevote/store/nameVoteStore'
import { pluginIdFromLink, pluginPath } from '../../plugins/lib/pluginLink'
import { addBotPath, botIdFromLink } from './addBotLink'

/** Link de uma mensagem (já conferido por safeHref): os de bot, de plugin, da votação do nome e de visitar uma call abrem aqui; o resto, no navegador. */
export function openLink(href: string): void {
  if (isNameVoteLink(href) && openNameVote()) return
  const botId = botIdFromLink(href, API_BASE_URL)
  const pluginId = pluginIdFromLink(href, API_BASE_URL)
  const guestToken = guestTokenFromUrl(href, [new URL(API_BASE_URL).origin])
  if (botId) router.push(addBotPath(botId))
  else if (pluginId) router.push(pluginPath(pluginId))
  else if (guestToken) router.push(`/visitante/${guestToken}` as never)
  else void Linking.openURL(href).catch(() => {})
}
