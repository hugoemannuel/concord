import { IS_WEB } from '../../../shared/lib/config'
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

export const pluginPath = (pluginId: string): string => `/plugins/${pluginId}`

/** O link para mandar a alguém: no app web, no próprio endereço (servidor próprio). */
export function pluginLink(pluginId: string, origin = IS_WEB ? location.origin : INVITE_WEB_ORIGIN): string {
  return origin + pluginPath(pluginId)
}
