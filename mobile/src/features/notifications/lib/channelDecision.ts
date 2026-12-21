import type { Message } from '../../chat/api/messages'
import { followsTopic, topicOfMessage } from '../../topics/lib/topicArrival'
import { useNotifySettingsStore } from '../store/notifySettingsStore'
import { mentionKindOf, muteDecision, type MuteDecision } from './notificationMute'

/**
 * O que uma mensagem de canal gera para mim pelas preferências do servidor e do canal (o mesmo muteDecision do
 * desktop): aviso, não lida e menção. Num tópico valem as dele, depois as do canal pai, e quem participa é avisado de
 * toda mensagem.
 */
export function channelDecision(message: Message, serverId: string | null | undefined, me: { id: string; username: string }, myRoleIds: readonly string[] = []): MuteDecision {
  const topic = topicOfMessage(message)
  const scope = useNotifySettingsStore.getState().resolve(serverId ?? null, message.channel_id ?? null, topic?.parent_id)
  return muteDecision(scope, mentionKindOf(message, me, myRoleIds), followsTopic(topic, message))
}
