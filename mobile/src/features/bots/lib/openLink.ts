import { router } from 'expo-router'
import { Linking } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { isNameVoteLink } from '../../namevote/lib/inviteLink'
import { openNameVote } from '../../namevote/store/nameVoteStore'
import { pluginIdFromLink, pluginPath } from '../../plugins/lib/pluginLink'
import { addBotPath, botIdFromLink } from './addBotLink'

/** Link de uma mensagem (já conferido por safeHref): os de bot, de plugin e da votação do nome abrem aqui; o resto, no navegador. */
export function openLink(href: string): void {
  if (isNameVoteLink(href) && openNameVote()) return
  const botId = botIdFromLink(href, API_BASE_URL)
  const pluginId = pluginIdFromLink(href, API_BASE_URL)
  if (botId) router.push(addBotPath(botId))
  else if (pluginId) router.push(pluginPath(pluginId))
  else void Linking.openURL(href).catch(() => {})
}
