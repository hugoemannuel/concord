import { ApiError } from '../../../shared/api/client'
import { MAX_SUGGESTION_LENGTH, normalizeSuggestion, suggestionErrorText, suggestionWhen } from './gameSuggestion'

describe('normalizeSuggestion', () => {
  it('apara os espaços', () => {
    expect(normalizeSuggestion('  Valheim  ')).toBe('Valheim')
  })
  it('vazio ou só espaços não envia', () => {
    expect(normalizeSuggestion('')).toBeNull()
    expect(normalizeSuggestion('   ')).toBeNull()
  })
  it('até 80 caracteres passa; acima não', () => {
    expect(MAX_SUGGESTION_LENGTH).toBe(80)
    expect(normalizeSuggestion('a'.repeat(80))).toBe('a'.repeat(80))
    expect(normalizeSuggestion('a'.repeat(81))).toBeNull()
  })
})

describe('suggestionErrorText', () => {
  it('no limite de envios mostra a mensagem do servidor, com maiúscula', () => {
    expect(suggestionErrorText(new ApiError(429, 'muitas sugestões, espere um pouco'))).toBe('Muitas sugestões, espere um pouco.')
  })
  it('qualquer outro erro: mensagem genérica', () => {
    expect(suggestionErrorText(new ApiError(500, 'boom'))).toBe('Não deu para enviar a sugestão. Tente de novo.')
    expect(suggestionErrorText(new Error('rede'))).toBe('Não deu para enviar a sugestão. Tente de novo.')
  })
})

describe('suggestionWhen', () => {
  it('data e hora curtas em pt-BR', () => {
    const iso = '2026-12-10T15:04:00Z'
    const expected = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
    expect(suggestionWhen(iso)).toBe(expected)
  })
})
