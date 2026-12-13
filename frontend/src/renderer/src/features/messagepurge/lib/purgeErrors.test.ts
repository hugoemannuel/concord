import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { failureText, purgeFailure } from './purgeErrors'

describe('erro ao apagar', () => {
  it('traduz cada código', () => {
    expect(purgeFailure(new ApiError(403, 'x', 'wrong_password'))).toEqual({ kind: 'message', message: 'Senha incorreta.' })
    expect(purgeFailure(new ApiError(409, 'x', 'purge_running'))).toEqual({ kind: 'running' })
    expect(purgeFailure(new ApiError(400, 'x', 'empty_scope'))).toEqual({ kind: 'empty' })
    expect(purgeFailure(new ApiError(429, 'x'))).toEqual({
      kind: 'message',
      message: 'Muitas tentativas. Espere alguns minutos e tente de novo.'
    })
    expect(purgeFailure(new Error('rede'))).toEqual({
      kind: 'message',
      message: 'Não foi possível apagar as mensagens. Tente de novo.'
    })
  })
})

describe('texto do erro', () => {
  it('em andamento avisa; vazio não mostra nada', () => {
    expect(failureText({ kind: 'running' })).toBe('Já tem uma limpeza em andamento.')
    expect(failureText({ kind: 'empty' })).toBeNull()
    expect(failureText({ kind: 'message', message: 'Senha incorreta.' })).toBe('Senha incorreta.')
  })
})
