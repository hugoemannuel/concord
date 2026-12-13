const mockApprove = jest.fn()
const mockDecline = jest.fn()
const mockToast = jest.fn()
jest.mock('../store/joinRequestsStore', () => ({
  useJoinRequestsStore: { getState: () => ({ approve: mockApprove, decline: mockDecline }) }
}))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: (...a: unknown[]) => mockToast(...a) }))

import { ApiError } from '../../../shared/api/client'
import { acceptRequest, refuseRequest, requesterName } from './joinRequestDecisions'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '' }

beforeEach(() => jest.clearAllMocks())

describe('decisões sobre pedidos (app)', () => {
  it('requesterName: nome de exibição, senão o @', () => {
    expect(requesterName({ ...bia, display_name: '' })).toBe('bia')
  })

  it('aceitar e recusar avisam', async () => {
    mockApprove.mockResolvedValue(undefined)
    mockDecline.mockResolvedValue(undefined)
    await acceptRequest('s1', bia)
    expect(mockToast).toHaveBeenCalledWith('Bia entrou no servidor.')
    await refuseRequest('s1', bia)
    expect(mockToast).toHaveBeenCalledWith('Pedido de Bia recusado.')
  })

  it('erros com mensagem própria', async () => {
    mockApprove.mockRejectedValue(new ApiError(403, 'x', 'banned'))
    await acceptRequest('s1', bia)
    expect(mockToast).toHaveBeenCalledWith('Bia está banido(a) deste servidor; o pedido foi recusado.', 'error')
    mockDecline.mockRejectedValue(new ApiError(409, 'x', 'not_pending'))
    await refuseRequest('s1', bia)
    expect(mockToast).toHaveBeenCalledWith('Este pedido já foi resolvido.', 'error')
    mockApprove.mockRejectedValue(new Error(''))
    await acceptRequest('s1', bia)
    expect(mockToast).toHaveBeenCalledWith('Não foi possível responder o pedido.', 'error')
  })
})
