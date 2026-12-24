import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { botErrorText } from './botErrors'

describe('botErrorText', () => {
  it('fala do problema em português, pelo código', () => {
    expect(botErrorText(new ApiError(409, 'x', 'too_many_bots'))).toContain('10 bots')
    expect(botErrorText(new ApiError(403, 'x', 'missing_permission'))).not.toContain('Não deu certo')
    expect(botErrorText(new ApiError(429, 'x'))).toContain('Espere')
  })

  it('o motivo da conferência do endereço vem do servidor', () => {
    const err = new ApiError(400, 'O endereço não aceitou a conexão.', 'interactions_url_failed')
    expect(botErrorText(err)).toBe('O endereço não aceitou a conexão.')
  })

  it('nunca mostra o texto cru do servidor', () => {
    expect(botErrorText(new ApiError(500, 'internal error', 'internal'))).toBe('Não deu certo agora. Tente de novo.')
    expect(botErrorText(new Error('boom'), 'Outro.')).toBe('Outro.')
    expect(botErrorText(null)).toBe('Não deu certo agora. Tente de novo.')
  })
})
