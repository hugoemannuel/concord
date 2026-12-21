import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import { channelChatPermissions, DIRECT_CHAT_PERMISSIONS, UNKNOWN_CHAT_PERMISSIONS, type ChatPermissions } from '../lib/chatPermissions'

/**
 * O que a pessoa pode fazer nas mensagens deste chat. Em canal, pelas permissões dela nele; em tópico, pelas do
 * canal pai; em DM e grupo, o fixo.
 */
export function useChatPermissions(serverId: string | undefined, channelId: string | undefined): ChatPermissions {
  const { channel, topic, perms } = useRoomAccess(serverId, channelId)
  if (!serverId || !channelId) return DIRECT_CHAT_PERMISSIONS
  if (perms === null || !channel) return UNKNOWN_CHAT_PERMISSIONS
  return channelChatPermissions(perms, Boolean(channel.is_system), { opensTopics: !topic && channel.type === 'text', locked: topic?.locked })
}
