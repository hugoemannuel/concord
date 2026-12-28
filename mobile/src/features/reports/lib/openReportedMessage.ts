import { useSearchStore } from '../../search/store/searchStore'
import { findServerChannel } from '../../topics/lib/openFromNotification'
import { channelRoute, topicRoute, type AppRoute } from '../../topics/lib/topicRoutes'
import type { ReportItem } from '../api/reports'

/** Abre a sala da mensagem denunciada e pula até ela. Fora da lista de canais, a sala é um tópico. */
export async function openReportedMessage(report: ReportItem, serverId: string, push: (route: AppRoute) => void): Promise<void> {
  const { channel_id: id, message_id: messageId } = report
  if (!id) return
  if (messageId) useSearchStore.getState().requestJump(`channel:${id}`, messageId)
  const channel = await findServerChannel(serverId, id)
  const name = report.channel_name ?? report.evidence_snapshot.message?.channel_name ?? ''
  push(channel ? channelRoute({ ...channel, serverId }) : topicRoute({ id, name, serverId, parentId: '' }))
}
