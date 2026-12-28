import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'

const h = vi.hoisted(() => ({
  createReport: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  close: vi.fn()
}))

vi.mock('../api/reports', () => ({ createReport: h.createReport }))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { success: h.success, error: h.error }
}))

import { submitReportForm } from './reportSubmit'

describe('submitReportForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('valida campos antes de chamar a API', async () => {
    const res = await submitReportForm(
      { kind: 'message', messageId: 'm1', authorId: 'u1', authorName: 'Ana', serverId: 's1' },
      { destination: 'server', category: 'other', details: '  ' },
      h.close
    )
    expect(res).toBe('Explique o motivo da denúncia')
    expect(h.createReport).not.toHaveBeenCalled()
  })

  it('envia denúncia de mensagem, mostra toast de sucesso e fecha', async () => {
    h.createReport.mockResolvedValue({ id: 'r1' })
    const res = await submitReportForm(
      { kind: 'message', messageId: 'm1', authorId: 'u1', authorName: 'Ana', serverId: 's1' },
      { destination: 'server', category: 'harassment', details: 'ofensa' },
      h.close
    )
    expect(res).toBeNull()
    expect(h.createReport).toHaveBeenCalledWith({
      target_type: 'message',
      destination: 'server',
      category: 'harassment',
      details: 'ofensa',
      message_id: 'm1',
      server_id: 's1'
    })
    expect(h.success).toHaveBeenCalledWith(
      'Denúncia enviada. Obrigado por ajudar a manter a Salinha segura.'
    )
    expect(h.close).toHaveBeenCalled()
  })

  it('denúncia de servidor leva só o id do servidor (nada do que está na tela)', async () => {
    h.createReport.mockResolvedValue({ id: 'r1' })
    const res = await submitReportForm(
      { kind: 'server', focus: 'look', serverId: 's1', name: 'Clube', iconUrl: '/i.png' },
      { destination: 'salinha', category: 'server_name', details: '' },
      h.close
    )
    expect(res).toBeNull()
    expect(h.createReport).toHaveBeenCalledWith({
      target_type: 'server',
      destination: 'salinha',
      category: 'server_name',
      details: '',
      server_id: 's1'
    })
  })

  it('traduz erro de denúncia duplicada', async () => {
    h.createReport.mockRejectedValue(new ApiError(409, 'dup', 'already_reported'))
    const res = await submitReportForm(
      { kind: 'profile', userId: 'u2', displayName: 'Bia' },
      { destination: 'salinha', category: 'explicit_avatar', details: '' },
      h.close
    )
    expect(res).toBe('Você já enviou uma denúncia para isso e ela está em análise.')
    expect(h.close).not.toHaveBeenCalled()
  })
})
