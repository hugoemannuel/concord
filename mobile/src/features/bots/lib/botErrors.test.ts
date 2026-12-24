import { ApiError } from '../../../shared/api/client'
import { botErrorText } from './botErrors'

describe('botErrorText', () => {
  it('fala do problema em português, pelo código', () => {
    expect(botErrorText(new ApiError(409, 'x', 'too_many_bots'))).toContain('10 bots')
    expect(botErrorText(new ApiError(403, 'x', 'missing_permission'))).not.toContain('Não deu certo')
    expect(botErrorText(new ApiError(429, 'x'))).toContain('Espere')
    expect(botErrorText(new ApiError(413, 'x'))).toContain('10 MB')
  })

  it('nunca mostra o texto cru do servidor', () => {
    expect(botErrorText(new ApiError(500, 'internal error', 'internal'))).toBe('Não deu certo agora. Tente de novo.')
    expect(botErrorText(new Error('boom'), 'Outro.')).toBe('Outro.')
    expect(botErrorText(null)).toBe('Não deu certo agora. Tente de novo.')
  })
})
