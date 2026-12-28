import * as Notifications from 'expo-notifications'
import type { ActiveRoom } from '../../chat/lib/unreadCounts'

/** O aviso é desta conversa? O de chamada fica: some quando ela acaba. */
export function isFromRoom(data: Record<string, unknown> | null | undefined, room: ActiveRoom): boolean {
  if (!data || data.type === 'call_invite') return false
  return (room.kind === 'channel' ? data.channel_id : data.conversation_id) === room.id
}

/** Abriu a conversa: tira da bandeja do Android os avisos dela, que já foram lidos. */
export async function clearTray(room: ActiveRoom): Promise<void> {
  try {
    const shown = await Notifications.getPresentedNotificationsAsync()
    const read = shown.filter((n) => isFromRoom(n.request.content.data, room))
    await Promise.all(read.map((n) => Notifications.dismissNotificationAsync(n.request.identifier)))
  } catch {
    // A bandeja é um extra: sem ela, o aviso só fica até a pessoa limpar.
  }
}
