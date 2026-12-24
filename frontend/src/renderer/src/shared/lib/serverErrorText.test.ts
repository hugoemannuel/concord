import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { serverErrorText } from './serverErrorText'

describe('serverErrorText', () => {
  it('usa a frase do servidor, com maiúscula e ponto', () => {
    expect(serverErrorText(new ApiError(429, 'muitos pedidos, espere um pouco'), 'padrão')).toBe(
      'Muitos pedidos, espere um pouco.'
    )
    expect(serverErrorText(new ApiError(400, 'Já tem ponto.'), 'padrão')).toBe('Já tem ponto.')
  })

  it.each([
    ['sem conexão', new TypeError('Failed to fetch')],
    ['tempo esgotado', new ApiError(0, 'Request timed out')],
    ['sessão perdida', new ApiError(401, 'token_invalid')],
    ['erro do servidor', new ApiError(500, 'tente de novo')],
    ['resposta sem frase', new ApiError(404, 'Request failed')]
  ])('%s: o texto da tela', (_, err) => {
    expect(serverErrorText(err, 'padrão')).toBe('padrão')
  })
})
