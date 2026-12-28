// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/hideMutedChannels.ts): a lista nunca aparece junto
// com um canal aberto, e as não lidas são por id de canal. Mudou lá, mude aqui.
import { isMutedNow, type NotifySettings } from '../../notifications/lib/notificationMute'

interface HideMutedInput {
  /** Silenciar é o do próprio canal: com o servidor silenciado, a lista não fica vazia. */
  settings: Record<string, NotifySettings>
  /** Não lidas por canal e por tópico. */
  unread: Record<string, number>
  /** Menções a mim, por canal e por tópico: aparecem mesmo no silenciado. */
  mentions: Record<string, number>
  topics: Record<string, { id: string; parent_id: string }>
  now: number
}

/** O canal some da lista: silenciado e sem nada novo nele nem nos tópicos dele. */
export function hidesChannel(channelId: string, { settings, unread, mentions, topics, now }: HideMutedInput): boolean {
  if (!isMutedNow(settings[channelId], now)) return false
  const hasNews = (id: string): boolean => (unread[id] ?? 0) + (mentions[id] ?? 0) > 0
  return !hasNews(channelId) && !Object.values(topics).some((topic) => topic.parent_id === channelId && hasNews(topic.id))
}
