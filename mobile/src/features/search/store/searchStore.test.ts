import { ApiError } from '../../../shared/api/client'
import { searchMessages } from '../api/search'
import { searchFailureMessage, useSearchStore } from './searchStore'

jest.mock('../api/search', () => ({ searchMessages: jest.fn() }))

const page = { results: [], total: 0, total_capped: false, offset: 0, limit: 25 }

beforeEach(() => {
  jest.clearAllMocks()
  useSearchStore.getState().close()
})

describe('searchStore', () => {
  it('busca com os filtros na URL e guarda a página', async () => {
    jest.mocked(searchMessages).mockResolvedValue(page)
    await useSearchStore.getState().run({ kind: 'conversation', id: 'd1' }, 'from:ana oi')
    const params = jest.mocked(searchMessages).mock.calls[0][1]
    expect(params.get('q')).toBe('oi')
    expect(params.get('from')).toBe('ana')
    expect(params.has('topics')).toBe(false)
    expect(useSearchStore.getState().page).toEqual(page)
  })

  it('no servidor, pede também as mensagens dos tópicos', async () => {
    jest.mocked(searchMessages).mockResolvedValue(page)
    await useSearchStore.getState().run({ kind: 'server', id: 's1' }, 'oi')
    expect(jest.mocked(searchMessages).mock.lastCall?.[1].get('topics')).toBe('1')
  })

  it('filtro inválido não vai ao servidor; erro do servidor vira texto', async () => {
    await useSearchStore.getState().run({ kind: 'server', id: 's1' }, 'has:xyz')
    expect(searchMessages).not.toHaveBeenCalled()
    expect(useSearchStore.getState().error).toMatch(/has: aceita/)
    jest.mocked(searchMessages).mockRejectedValue(new ApiError(429, 'x'))
    await useSearchStore.getState().run({ kind: 'server', id: 's1' }, 'oi')
    expect(useSearchStore.getState().error).toBe(searchFailureMessage(new ApiError(429, 'x')))
  })

  it('erros do servidor em português', () => {
    expect(searchFailureMessage(new ApiError(400, 'x'))).toBe('Não entendi essa busca. Confira os filtros.')
    expect(searchFailureMessage(new ApiError(404, 'x'))).toBe('Você não tem acesso a essas mensagens.')
    expect(searchFailureMessage(new ApiError(0, 'x'))).toBe('Sem conexão com o servidor.')
    expect(searchFailureMessage(new ApiError(500, 'x'))).toBe('Não foi possível buscar agora.')
    expect(searchFailureMessage(new Error('x'))).toBe('Não foi possível buscar agora.')
  })

  it('pedido de pular guarda a sala e a mensagem até alguém limpar', () => {
    useSearchStore.getState().requestJump('channel:c1', 'm1')
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
    useSearchStore.getState().clearJump()
    expect(useSearchStore.getState().pendingJump).toBeNull()
  })
})
