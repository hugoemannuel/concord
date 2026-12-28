import { useRoomAccess, type RoomAccess } from '../../topics/hooks/useRoomAccess'
import { channelChatPermissions, DIRECT_CHAT_PERMISSIONS, UNKNOWN_CHAT_PERMISSIONS, type ChatPermissions } from '../lib/chatPermissions'
import { channelWriteAccess, OPEN_ACCESS, type WriteAccess } from '../lib/writeAccess'
import { useDmAccess } from './useDmAccess'
import type { ChatTarget } from './useRoomMessages'

export interface ChatAccess {
  /** O que a pessoa pode fazer nas mensagens. */
  permissions: ChatPermissions
  /** O que ela pode escrever: o aviso no lugar do campo, anexos, /tts e o modo lento. */
  access: WriteAccess
}

function channelAccess({ channel, topic, perms }: RoomAccess): ChatAccess {
  // Sem os cargos ainda, mostra: o servidor é quem decide.
  if (perms === null || !channel) return { permissions: UNKNOWN_CHAT_PERMISSIONS, access: OPEN_ACCESS }
  return {
    permissions: channelChatPermissions(perms, Boolean(channel.is_system), { opensTopics: !topic && channel.type === 'text', locked: topic?.locked }),
    access: channelWriteAccess(perms, { slowmodeSeconds: channel.slowmode_seconds, isTopic: Boolean(topic) })
  }
}

/**
 * O que a pessoa pode fazer e escrever neste chat. Em canal, pelas permissões dela nele; em tópico, pelas do canal
 * pai; em DM e grupo, o fixo (menos com bot e com quem ela bloqueou).
 */
export function useChatPermissions(target: ChatTarget, serverId: string | undefined): ChatAccess {
  const inChannel = target.kind === 'channel'
  const room = useRoomAccess(inChannel ? serverId : undefined, inChannel ? target.id : undefined)
  const dm = useDmAccess(inChannel ? undefined : target.id)
  if (inChannel && serverId) return channelAccess(room)
  return { permissions: DIRECT_CHAT_PERMISSIONS, access: dm }
}
