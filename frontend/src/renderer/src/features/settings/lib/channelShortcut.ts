import type { ConversationSummary } from '../../chat/api/conversations'
import { conversationRoute } from '../../chat/lib/conversations'
import type { Channel } from '../../servers/api/channels'
import { nextTarget } from '../../servers/lib/navOrder'
import { serverNavTargets, type NavTarget } from '../../topics/lib/topicNav'
import { parseTopicPath } from '../../topics/lib/topicRoute'
import type { TopicMap } from '../../topics/lib/topicState'

export interface ChannelShortcutInput {
  path: string
  /** 1 = próximo, -1 = anterior. */
  dir: 1 | -1
  onlyUnread: boolean
  channels: Channel[]
  topics: TopicMap
  conversations: ConversationSummary[]
  meId: string | undefined
  unreadByRoom: Record<string, number>
  now: number
}

const SERVER = /^\/servers\/([^/]+)/

/** Os lugares por onde o atalho anda: canais e tópicos do servidor ou, fora dele, as DMs. */
function places(input: ChannelShortcutInput, hasNews: (room: string) => boolean): NavTarget[] {
  const serverId = SERVER.exec(input.path)?.[1]
  if (!serverId) {
    return input.conversations.map((c) => ({
      path: conversationRoute(c, input.meId),
      room: `conversation:${c.id}`
    }))
  }
  const { channels, topics, now } = input
  return serverNavTargets({
    serverId,
    channels,
    topics,
    now,
    hasNews: (id) => hasNews(`channel:${id}`),
    activeId: parseTopicPath(input.path)?.topicId
  })
}

/** Para onde vai "próximo/anterior canal ou conversa" (null = lugar nenhum). */
export function channelShortcutTarget(input: ChannelShortcutInput): string | null {
  const hasNews = (room: string): boolean => (input.unreadByRoom[room] ?? 0) > 0
  const rooms = new Map(places(input, hasNews).map((p) => [p.path, p.room] as const))
  const unread = (path: string): boolean => hasNews(rooms.get(path) ?? '')
  return nextTarget([...rooms.keys()], input.path, input.dir, input.onlyUnread ? unread : undefined)
}
