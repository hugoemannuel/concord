import { useChatStore } from '../../chat/store/chatStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { resolveScope } from '../../notifications/lib/notificationMute'
import { useNow } from '../../../shared/hooks/useNow'
import { channelBadge, type ChannelBadge } from '../../servers/lib/channelBadge'
import type { Topic } from '../api/topics'
import { roomHasNews } from '../lib/topicState'

/** Selo de não lidas ou menções do tópico, com o silenciar dele, do canal e do servidor. */
export function useTopicUnread(topic: Topic): { badge: ChannelBadge | null; muted: boolean } {
  const room = `channel:${topic.id}`
  const mentions = useChatStore((s) => s.mentionsByRoom[room] ?? 0)
  const unread = useChatStore((s) => s.unreadByRoom[room] ?? 0)
  const server = useNotifySettingsStore((s) => s.servers[topic.server_id])
  const own = useNotifySettingsStore((s) => s.channels[topic.id])
  const parent = useNotifySettingsStore((s) => s.channels[topic.parent_id])
  const { muted } = resolveScope(server, own, useNow(), parent)
  return { badge: channelBadge(mentions, unread, muted), muted }
}

/** Tem não lida ou menção nesta sala? (sem assinar sala a sala) */
export function useRoomNews(): (topicId: string) => boolean {
  const unreadByRoom = useChatStore((s) => s.unreadByRoom)
  const mentionsByRoom = useChatStore((s) => s.mentionsByRoom)
  return (id) => roomHasNews({ unreadByRoom, mentionsByRoom }, id)
}
