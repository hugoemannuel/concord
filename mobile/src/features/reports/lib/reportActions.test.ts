import { canDeleteReportedMessage, deleteReportedMessage, resolveServerReportAction } from './reportActions'

const mockDeleteMessage = jest.fn()
const mockToast = jest.fn()

jest.mock('../../chat/api/messageActions', () => ({
  deleteMessage: (...a: unknown[]) => mockDeleteMessage(...a)
}))
jest.mock('../../../shared/store/toastStore', () => ({
  showToast: (...a: unknown[]) => mockToast(...a)
}))

const baseReport = {
  id: 'r1',
  target_type: 'message' as const,
  destination: 'server' as const,
  status: 'open' as const,
  category: 'harassment',
  details: '',
  reporter_id: 'u1',
  channel_id: 'c1',
  message_id: 'm1',
  evidence_snapshot: {},
  resolution_note: '',
  created_at: '2026-12-14T10:00:00Z'
}

describe('reportActions', () => {
  beforeEach(() => jest.clearAllMocks())

  it('canDeleteReportedMessage só libera quando aberta e com channel_id + message_id', () => {
    expect(canDeleteReportedMessage(baseReport)).toBe(true)
    expect(canDeleteReportedMessage({ ...baseReport, status: 'resolved' })).toBe(false)
    expect(canDeleteReportedMessage({ ...baseReport, channel_id: null })).toBe(false)
    expect(canDeleteReportedMessage({ ...baseReport, message_id: null })).toBe(false)
  })

  it('deleteReportedMessage exclui no canal e avisa sucesso ou falha', async () => {
    mockDeleteMessage.mockResolvedValueOnce(undefined)
    await deleteReportedMessage(baseReport)
    expect(mockDeleteMessage).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1')
    expect(mockToast).toHaveBeenCalledWith('Mensagem excluída.')

    mockDeleteMessage.mockRejectedValueOnce(new Error('fail'))
    await deleteReportedMessage(baseReport)
    expect(mockToast).toHaveBeenLastCalledWith('Não foi possível excluir a mensagem.', 'error')
  })

  it('resolveServerReportAction avisa conforme ação ou erro', async () => {
    const resolve = jest.fn().mockResolvedValue({})
    await resolveServerReportAction(resolve, 's1', 'r1', 'resolved', 'ok')
    expect(mockToast).toHaveBeenCalledWith('Denúncia marcada como resolvida.')

    await resolveServerReportAction(resolve, 's1', 'r1', 'dismissed', '')
    expect(mockToast).toHaveBeenLastCalledWith('Denúncia arquivada.')

    resolve.mockRejectedValueOnce(new Error('409'))
    await resolveServerReportAction(resolve, 's1', 'r1', 'resolved', '')
    expect(mockToast).toHaveBeenLastCalledWith('Não foi possível atualizar a denúncia.', 'error')
  })
})
