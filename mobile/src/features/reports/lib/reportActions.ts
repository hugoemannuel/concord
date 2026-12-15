// Cópia adaptada do desktop (frontend/src/renderer/src/features/reports/lib/reportActions.ts): mantenha os dois iguais.
import { showToast } from '../../../shared/store/toastStore'
import { deleteMessage } from '../../chat/api/messageActions'
import type { ReportItem } from '../api/reports'

export function canDeleteReportedMessage(rep: ReportItem): boolean {
  return rep.status === 'open' && Boolean(rep.channel_id && rep.message_id)
}

export async function deleteReportedMessage(rep: ReportItem): Promise<void> {
  if (!rep.channel_id || !rep.message_id) return
  try {
    await deleteMessage({ kind: 'channel', id: rep.channel_id }, rep.message_id)
    showToast('Mensagem excluída.')
  } catch {
    showToast('Não foi possível excluir a mensagem.', 'error')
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
    showToast(action === 'resolved' ? 'Denúncia marcada como resolvida.' : 'Denúncia arquivada.')
  } catch {
    showToast('Não foi possível atualizar a denúncia.', 'error')
  }
}
