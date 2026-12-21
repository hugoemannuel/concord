// Tudo que o "Encontre ou comece uma conversa" (Ctrl+K) sabe abrir.
import type { ConversationSummary } from '../../chat/api/conversations'
import { conversationRoute, conversationTitle } from '../../chat/lib/conversations'
import type { Channel } from '../../servers/api/channels'
import type { Server } from '../../servers/api/servers'
import { channelPath, topicPath } from '../../topics/lib/topicRoute'
import { isArchived, topicsOfServer, type TopicMap } from '../../topics/lib/topicState'
import type { useFriendStore } from '../store/friendStore'
import type { SwitcherItem } from './quickSwitcher'

type Friend = ReturnType<typeof useFriendStore.getState>['friends'][number]

export interface SwitcherSources {
  conversations: ConversationSummary[]
  friends: Friend[]
  servers: Server[]
  channelsByServer: Record<string, Channel[]>
  topics: TopicMap
  meId: string | undefined
  now: number
}

type Person = Pick<Friend, 'id' | 'avatar_url' | 'avatar_decoration_url'>

const avatarOf = (user: Person): SwitcherItem['avatar'] => ({
  userId: user.id,
  url: user.avatar_url,
  decorationUrl: user.avatar_decoration_url
})

function conversationItem(c: ConversationSummary, meId: string | undefined): SwitcherItem {
  const base = {
    key: `conv:${c.id}`,
    kind: 'person' as const,
    label: conversationTitle(c, meId),
    route: conversationRoute(c, meId),
    avatar: c.other_user ? avatarOf(c.other_user) : undefined
  }
  if (c.type === 'group') return { ...base, hint: `${(c.members ?? []).length} membros` }
  return { ...base, hint: c.other_user?.username ?? '', nameStyle: c.other_user?.name_style }
}

const friendItem = (f: Friend): SwitcherItem => ({
  key: `friend:${f.id}`,
  kind: 'person',
  label: f.display_name || f.username,
  hint: f.username,
  route: `/dm/${f.id}`,
  avatar: avatarOf(f),
  nameStyle: f.name_style
})

const serverItem = (s: Server): SwitcherItem => ({
  key: `server:${s.id}`,
  kind: 'server',
  label: s.name,
  hint: 'Servidor',
  route: `/servers/${s.id}`,
  iconUrl: s.icon_url
})

const channelItem = (s: Server, ch: Channel): SwitcherItem => ({
  key: `channel:${ch.id}`,
  kind: 'channel',
  label: ch.type === 'forum' ? ch.name : `#${ch.name}`,
  hint: s.name,
  route: channelPath(s.id, ch.id)
})

function topicItems(s: Server, topics: TopicMap, now: number): SwitcherItem[] {
  return topicsOfServer(topics, s.id)
    .filter((topic) => !isArchived(topic, now))
    .map((topic) => ({
      key: `topic:${topic.id}`,
      kind: 'channel',
      label: topic.name,
      hint: `Tópico em ${s.name}`,
      route: topicPath(topic)
    }))
}

/** Conversas, amigos sem conversa, servidores, canais (menos voz) e tópicos ativos conhecidos. */
export function switcherItems(from: SwitcherSources): SwitcherItem[] {
  const conversations = from.conversations.map((c) => conversationItem(c, from.meId))
  const seen = new Set(conversations.map((item) => item.route))
  return [
    ...conversations,
    ...from.friends.map(friendItem).filter((item) => !seen.has(item.route)),
    ...from.servers.map(serverItem),
    ...from.servers.flatMap((s) => [
      ...(from.channelsByServer[s.id] ?? []).filter((ch) => ch.type !== 'voice').map((ch) => channelItem(s, ch)),
      ...topicItems(s, from.topics, from.now)
    ])
  ]
}
