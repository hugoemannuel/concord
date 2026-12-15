import { showToast } from '../../../shared/store/toastStore'
import { deleteChannelMessage } from '../../chat/api/messages'
import type { ReportItem } from '../api/reports'

export function canDeleteReportedMessage(rep: ReportItem): boolean {
  return rep.status === 'open' && Boolean(rep.channel_id && rep.message_id)
}

export async function deleteReportedMessage(rep: ReportItem): Promise<void> {
  if (!rep.channel_id || !rep.message_id) return
  try {
    await deleteChannelMessage(rep.channel_id, rep.message_id)
    showToast.success('Mensagem excluída.')
  } catch {
    showToast.error('Não foi possível excluir a mensagem.')
  }
}

export async function resolveServerReportAction(
  resolve: (
    serverId: string,
    reportId: string,
    action: 'resolved' | 'dismissed',
    note: string
  ) => Promise<unknown>,
  serverId: string,
  reportId: string,
  action: 'resolved' | 'dismissed',
  note: string
): Promise<void> {
  try {
    await resolve(serverId, reportId, action, note)
    showToast.success(
      action === 'resolved' ? 'Denúncia marcada como resolvida.' : 'Denúncia arquivada.'
    )
  } catch {
    showToast.error('Não foi possível atualizar a denúncia.')
  }
}
