import { ApiError } from '../../../shared/api/client'
import { MAX_SUGGESTION_LENGTH, normalizeSuggestion, suggestionDate, suggestionErrorText } from './gameSuggestion'

describe('normalizeSuggestion', () => {
  it('apara e junta os espaços', () => {
    expect(normalizeSuggestion('  Project   Zomboid \n')).toBe('Project Zomboid')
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

describe('suggestionDate', () => {
  it('dia, mês e hora, no formato do Brasil', () => {
    expect(suggestionDate('2026-12-11T13:05:00Z')).toMatch(/^\d{2}\/12(\/2026)?,? \d{2}:05$/)
  })
})
