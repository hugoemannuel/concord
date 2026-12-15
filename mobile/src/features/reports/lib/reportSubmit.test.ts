import { ApiError } from '../../../shared/api/client'
import { submitReportForm } from './reportSubmit'

const mockCreateReport = jest.fn()
const mockToast = jest.fn()

jest.mock('../api/reports', () => ({
  createReport: (...a: unknown[]) => mockCreateReport(...a)
}))
jest.mock('../../../shared/store/toastStore', () => ({
  showToast: (...a: unknown[]) => mockToast(...a)
}))

const msgTarget = {
  kind: 'message' as const,
  messageId: 'm1',
  authorId: 'u2',
  authorName: 'Bia',
  serverId: 's1'
}

describe('submitReportForm', () => {
  beforeEach(() => jest.clearAllMocks())

  it('retorna erro local sem chamar API quando "other" está vazio', async () => {
    const onClose = jest.fn()
    const err = await submitReportForm(msgTarget, { destination: 'server', category: 'other', details: ' ' }, onClose)
    expect(err).toBe('Explique o motivo da denúncia')
    expect(mockCreateReport).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('envia denúncia válida, avisa no toast e fecha', async () => {
    mockCreateReport.mockResolvedValueOnce({ id: 'r1' })
    const onClose = jest.fn()
    const err = await submitReportForm(
      msgTarget,
      { destination: 'server', category: 'harassment', details: '  ofensa direta  ' },
      onClose
    )
    expect(err).toBeNull()
    expect(mockCreateReport).toHaveBeenCalledWith({
      target_type: 'message',
      destination: 'server',
      category: 'harassment',
      details: 'ofensa direta',
      message_id: 'm1',
      reported_user_id: undefined,
      server_id: 's1'
    })
    expect(mockToast).toHaveBeenCalledWith('Denúncia enviada. Obrigado por ajudar a manter a Salinha segura.')
    expect(onClose).toHaveBeenCalled()
  })

  it('traduz erro already_reported sem fechar a folha', async () => {
    mockCreateReport.mockRejectedValueOnce(new ApiError(409, 'dup', 'already_reported'))
    const onClose = jest.fn()
    const err = await submitReportForm(
      msgTarget,
      { destination: 'salinha', category: 'harassment', details: '' },
      onClose
    )
    expect(err).toContain('já enviou')
    expect(onClose).not.toHaveBeenCalled()
  })
})
