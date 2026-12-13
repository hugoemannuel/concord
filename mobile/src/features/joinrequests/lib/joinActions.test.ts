const mockSend = jest.fn()
const mockCancel = jest.fn()
const mockToast = jest.fn()
jest.mock('../api/joinRequests', () => ({
  sendJoinRequest: (...a: unknown[]) => mockSend(...a),
  cancelJoinRequest: (...a: unknown[]) => mockCancel(...a)
}))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: (...a: unknown[]) => mockToast(...a) }))

import { ApiError } from '../../../shared/api/client'
import { cancelRequest, requestToJoin } from './joinActions'

beforeEach(() => jest.clearAllMocks())

describe('requestToJoin (app)', () => {
  it('envia, avisa e devolve o estado novo', async () => {
    mockSend.mockResolvedValue({ state: 'pending' })
    await expect(requestToJoin('s1', 'Clube')).resolves.toEqual({ state: 'pending' })
    expect(mockToast).toHaveBeenCalledWith('Pedido enviado para Clube.')
  })

  it('cooldown vira declined com o retry_at, sem aviso de erro', async () => {
    mockSend.mockRejectedValue(new ApiError(429, 'espere', 'cooldown', { retry_at: '2026-12-14T00:00:00Z' }))
    await expect(requestToJoin('s1', 'X')).resolves.toEqual({ state: 'declined', retry_at: '2026-12-14T00:00:00Z' })
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('outro erro: aviso de erro e null', async () => {
    mockSend.mockRejectedValue(new Error('caiu'))
    await expect(requestToJoin('s1', 'X')).resolves.toBeNull()
    expect(mockToast).toHaveBeenCalledWith('Não foi possível enviar o pedido.', 'error')
  })
})

describe('cancelRequest (app)', () => {
  it('cancelado ou já sem pedido (404): volta a poder pedir', async () => {
    mockCancel.mockResolvedValue(undefined)
    await expect(cancelRequest('s1')).resolves.toEqual({ state: 'none' })
    mockCancel.mockRejectedValue(new ApiError(404, 'x', 'not_found'))
    await expect(cancelRequest('s1')).resolves.toEqual({ state: 'none' })
  })

  it('outro erro: aviso e null', async () => {
    mockCancel.mockRejectedValue(new Error('caiu'))
    await expect(cancelRequest('s1')).resolves.toBeNull()
    expect(mockToast).toHaveBeenCalledWith('Não foi possível cancelar o pedido.', 'error')
  })
})
