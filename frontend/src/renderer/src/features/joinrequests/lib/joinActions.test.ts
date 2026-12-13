import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  sendJoinRequest: vi.fn(),
  cancelJoinRequest: vi.fn(),
  success: vi.fn(),
  error: vi.fn()
}))
vi.mock('../api/joinRequests', () => ({ sendJoinRequest: h.sendJoinRequest, cancelJoinRequest: h.cancelJoinRequest }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { success: h.success, error: h.error } }))

import { ApiError } from '../../../shared/api/client'
import { cancelRequest, requestToJoin } from './joinActions'

describe('requestToJoin', () => {
  beforeEach(() => Object.values(h).forEach((fn) => fn.mockReset()))

  it('envia, avisa e devolve o estado novo', async () => {
    h.sendJoinRequest.mockResolvedValue({ state: 'pending' })
    await expect(requestToJoin('s1', 'Clube dos Jogos')).resolves.toEqual({ state: 'pending' })
    expect(h.success).toHaveBeenCalledWith('Pedido enviado para Clube dos Jogos.')
  })

  it('recusado há pouco: devolve declined com o retry_at do servidor, sem aviso de erro', async () => {
    h.sendJoinRequest.mockRejectedValue(
      new ApiError(429, 'espere', 'cooldown', { retry_at: '2026-12-14T00:00:00Z' })
    )
    await expect(requestToJoin('s1', 'X')).resolves.toEqual({ state: 'declined', retry_at: '2026-12-14T00:00:00Z' })
    expect(h.error).not.toHaveBeenCalled()
  })

  it('outro erro: aviso de erro e null', async () => {
    h.sendJoinRequest.mockRejectedValue(new Error('caiu'))
    await expect(requestToJoin('s1', 'X')).resolves.toBeNull()
    expect(h.error).toHaveBeenCalledWith('Não foi possível enviar o pedido.')
  })
})

describe('cancelRequest', () => {
  beforeEach(() => Object.values(h).forEach((fn) => fn.mockReset()))

  it('cancelado: volta a poder pedir', async () => {
    h.cancelJoinRequest.mockResolvedValue(undefined)
    await expect(cancelRequest('s1')).resolves.toEqual({ state: 'none' })
  })

  it('já não havia pedido (404): também volta a poder pedir', async () => {
    h.cancelJoinRequest.mockRejectedValue(new ApiError(404, 'não encontrado', 'not_found'))
    await expect(cancelRequest('s1')).resolves.toEqual({ state: 'none' })
  })

  it('outro erro: aviso e null', async () => {
    h.cancelJoinRequest.mockRejectedValue(new Error('caiu'))
    await expect(cancelRequest('s1')).resolves.toBeNull()
    expect(h.error).toHaveBeenCalledWith('Não foi possível cancelar o pedido.')
  })
})
