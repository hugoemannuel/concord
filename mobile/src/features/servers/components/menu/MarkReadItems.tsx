import { MenuItem } from '../../../../shared/ui/MenuItem'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { markChannelRead, markServerRead } from '../../../notifications/lib/markRead'

function MarkReadItem({ hasNews, onPress }: { hasNews: boolean; onPress: () => void }) {
  return <MenuItem icon="checkmark" label="Marcar como lido" disabled={!hasNews} onPress={onPress} />
}

/** "Marcar como lido" do menu do servidor; apagado quando não há nada novo. */
export function MarkServerReadItem({ serverId, onDone }: { serverId: string; onDone: () => void }) {
  const hasNews = useUnreadStore((s) => Boolean(s.byServer[serverId] || s.mentionsByServer[serverId]))
  const press = (): void => {
    markServerRead(serverId)
    onDone()
  }
  return <MarkReadItem hasNews={hasNews} onPress={press} />
}

/** O canal tem algo para marcar como lido? */
export const useChannelNews = (channelId: string): boolean => useUnreadStore((s) => Boolean(s.byChannel[channelId] || s.mentionsByChannel[channelId]))

/** "Marcar como lido" do menu do canal. */
export function MarkChannelReadItem({ channelId, serverId, onDone }: { channelId: string; serverId: string; onDone: () => void }) {
  const hasNews = useChannelNews(channelId)
  const press = (): void => {
    markChannelRead(channelId, serverId)
    onDone()
  }
  return <MarkReadItem hasNews={hasNews} onPress={press} />
}
