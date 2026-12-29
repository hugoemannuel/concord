import { ApiError } from '../api/client'
import { errorMessage } from './errorMessage'

describe('errorMessage', () => {
  it('a mensagem do erro, ou o padrão da tela', () => {
    expect(errorMessage(new ApiError(400, 'Título curto demais'), 'Falhou.')).toBe('Título curto demais')
    expect(errorMessage(new Error('caiu'), 'Falhou.')).toBe('caiu')
    expect(errorMessage(new Error(''), 'Falhou.')).toBe('Falhou.')
    expect(errorMessage('x', 'Falhou.')).toBe('Falhou.')
  })

  it('sem rede ou sem resposta: o texto da tela, não o do sistema em inglês', () => {
    expect(errorMessage(new TypeError('Network request failed'), 'Falhou.')).toBe('Falhou.')
    expect(errorMessage(new ApiError(0, 'Request timed out'), 'Falhou.')).toBe('Falhou.')
    expect(errorMessage(new ApiError(500, 'Request failed'), 'Falhou.')).toBe('Falhou.')
  })
})
