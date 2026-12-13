import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ approve: vi.fn(), decline: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('../store/joinRequestsStore', () => ({
  useJoinRequestsStore: { getState: () => ({ approve: h.approve, decline: h.decline }) }
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { success: h.success, error: h.error } }))

import { ApiError } from '../../../shared/api/client'
import { acceptRequest, refuseRequest, requesterName } from './joinRequestDecisions'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '' }

describe('decisões sobre pedidos de entrada', () => {
  beforeEach(() => Object.values(h).forEach((fn) => fn.mockReset()))

  it('requesterName: nome de exibição, senão o @', () => {
    expect(requesterName(bia)).toBe('Bia')
    expect(requesterName({ ...bia, display_name: '' })).toBe('bia')
  })

  it('aceitar avisa que entrou', async () => {
    h.approve.mockResolvedValue(undefined)
    await acceptRequest('s1', bia)
    expect(h.approve).toHaveBeenCalledWith('s1', 'r1')
    expect(h.success).toHaveBeenCalledWith('Bia entrou no servidor.')
  })

  it('recusar avisa a recusa', async () => {
    h.decline.mockResolvedValue(undefined)
    await refuseRequest('s1', bia)
    expect(h.success).toHaveBeenCalledWith('Pedido de Bia recusado.')
  })

  it('banido entre pedir e aceitar: mensagem própria', async () => {
    h.approve.mockRejectedValue(new ApiError(403, 'banido', 'banned'))
    await acceptRequest('s1', bia)
    expect(h.error).toHaveBeenCalledWith('Bia está banido(a) deste servidor; o pedido foi recusado.')
  })

  it('outro admin já resolveu: avisa sem susto', async () => {
    h.decline.mockRejectedValue(new ApiError(409, 'resolvido', 'not_pending'))
    await refuseRequest('s1', bia)
    expect(h.error).toHaveBeenCalledWith('Este pedido já foi resolvido.')
  })

  it('erro qualquer: mensagem genérica', async () => {
    h.approve.mockRejectedValue(new Error(''))
    await acceptRequest('s1', bia)
    expect(h.error).toHaveBeenCalledWith('Não foi possível responder o pedido.')
  })
})
