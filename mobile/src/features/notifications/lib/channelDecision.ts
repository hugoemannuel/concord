import type { Message } from '../../chat/api/messages'
import { useNotifySettingsStore } from '../store/notifySettingsStore'
import { mentionKindOf, muteDecision, type MuteDecision } from './notificationMute'

/**
 * O que uma mensagem de canal gera para mim pelas preferências do servidor e do canal (o mesmo muteDecision do
 * desktop): aviso, não lida e menção.
 */
export function channelDecision(message: Message, serverId: string | null | undefined, me: { id: string; username: string }, myRoleIds: readonly string[] = []): MuteDecision {
  const scope = useNotifySettingsStore.getState().resolve(serverId ?? null, message.channel_id ?? null)
  return muteDecision(scope, mentionKindOf(message, me, myRoleIds))
}
