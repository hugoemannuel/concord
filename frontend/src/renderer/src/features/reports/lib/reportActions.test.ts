import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReportItem } from '../api/reports'

const h = vi.hoisted(() => ({
  del: vi.fn(),
  success: vi.fn(),
  error: vi.fn()
}))

vi.mock('../../chat/api/messages', () => ({ deleteChannelMessage: h.del }))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { success: h.success, error: h.error }
}))

import {
  canDeleteReportedMessage,
  deleteReportedMessage,
  resolveServerReportAction
} from './reportActions'

const rep = (over: Partial<ReportItem> = {}): ReportItem => ({
  id: 'r1',
  target_type: 'message',
  destination: 'server',
  status: 'open',
  category: 'harassment',
  details: '',
  reporter_id: 'u1',
  channel_id: 'c1',
  message_id: 'm1',
  evidence_snapshot: {},
  resolution_note: '',
  created_at: '2026-12-14T20:00:00Z',
  ...over
})

describe('reportActions', () => {
  beforeEach(() => vi.clearAllMocks())

  it('canDeleteReportedMessage exige status open, canal e mensagem', () => {
    expect(canDeleteReportedMessage(rep())).toBe(true)
    expect(canDeleteReportedMessage(rep({ status: 'resolved' }))).toBe(false)
    expect(canDeleteReportedMessage(rep({ message_id: null }))).toBe(false)
  })

  it('deleteReportedMessage exclui e mostra toast', async () => {
    h.del.mockResolvedValueOnce(undefined)
    await deleteReportedMessage(rep())
    expect(h.del).toHaveBeenCalledWith('c1', 'm1')
    expect(h.success).toHaveBeenCalledWith('Mensagem excluída.')

    h.del.mockRejectedValueOnce(new Error('erro'))
    await deleteReportedMessage(rep())
    expect(h.error).toHaveBeenCalledWith('Não foi possível excluir a mensagem.')
  })

  it('resolveServerReportAction mostra toast para sucesso e erro', async () => {
    const resolve = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('fail'))
    await resolveServerReportAction(resolve, 's1', 'r1', 'resolved', 'ok')
    expect(h.success).toHaveBeenCalledWith('Denúncia marcada como resolvida.')
    await resolveServerReportAction(resolve, 's1', 'r1', 'dismissed', '')
    expect(h.error).toHaveBeenCalledWith('Não foi possível atualizar a denúncia.')
  })
})
