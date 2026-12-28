import { ApiError } from '../../../shared/api/client'
import { removePending, retryReasonOf, retryText, settlePending, updatePending, type PendingMessage } from './pendingMessages'

const pending = (localId: string, content: string, status: PendingMessage['status'] = 'sending'): PendingMessage => ({ localId, content, replyToId: null, mentionRoleIds: [], status, error: null })
const ids = (list: PendingMessage[]) => list.map((p) => p.localId)

describe('mensagens pendentes', () => {
  it('marca a falha e volta a "enviando" ao tentar de novo', () => {
    const failed = updatePending([pending('a', 'oi'), pending('b', 'tudo bem?')], 'a', { status: 'failed', error: 'Você está sem internet.' })
    expect(failed[0]).toMatchObject({ status: 'failed', error: 'Você está sem internet.' })
    expect(updatePending(failed, 'a', { status: 'sending', error: null })[0]).toMatchObject({ status: 'sending', error: null })
  })

  it('remover ou atualizar quem não existe não muda a lista', () => {
    const list = [pending('a', 'oi')]
    expect(removePending(list, 'x')).toBe(list)
    expect(updatePending(list, 'x', { status: 'failed' })).toBe(list)
    expect(removePending(list, 'a')).toEqual([])
  })

  it('a mensagem chegou do servidor: sai a pendente igual mais antiga', () => {
    const list = [pending('a', 'ok', 'failed'), pending('b', 'ok'), pending('c', 'outra')]
    expect(ids(settlePending(list, ' ok '))).toEqual(['b', 'c'])
    expect(settlePending(list, 'nada igual')).toBe(list)
  })
})

describe('falha que vale tentar de novo', () => {
  it('rede caiu, sem resposta e servidor reiniciando', () => {
    expect(retryReasonOf(new TypeError('Network request failed'))).toBe('no-connection')
    expect(retryReasonOf(new ApiError(0, 'timeout'))).toBe('no-answer')
    expect([502, 503, 504].map((s) => retryReasonOf(new ApiError(s, 'x')))).toEqual(['restarting', 'restarting', 'restarting'])
  })

  it('sem permissão, inválida, limite: não adianta repetir', () => {
    expect([403, 400, 429, 500].map((s) => retryReasonOf(new ApiError(s, 'x')))).toEqual([null, null, null, null])
    expect(retryReasonOf(new Error('x'))).toBeNull()
    expect(retryReasonOf(null)).toBeNull()
  })

  it('o texto diz se é a internet da pessoa', () => {
    expect(retryText('no-connection', false)).toBe('Você está sem internet.')
    expect(retryText('no-connection', true)).toBe('Sem conexão com o servidor.')
    expect(retryText('no-answer', true)).toBe('O servidor não respondeu a tempo.')
    expect(retryText('restarting', true)).toBe('O servidor está reiniciando. Tente de novo em instantes.')
  })
})
