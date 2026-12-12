import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { canSendGame, MAX_GAME, normalizeGame, sendResult, SEND_ERROR, suggestionDate, suggestionError } from './gameSuggestion'

describe('normalizeGame', () => {
  it('apara e junta os espaços', () => {
    expect(normalizeGame('  Project   Zomboid \n')).toBe('Project Zomboid')
    expect(normalizeGame('   ')).toBe('')
  })
})

describe('canSendGame', () => {
  it('só com texto e sem outro envio em andamento', () => {
    expect(canSendGame('', 'idle')).toBe(false)
    expect(canSendGame('   ', 'idle')).toBe(false)
    expect(canSendGame('Valheim', 'idle')).toBe(true)
    expect(canSendGame('Valheim', 'sent')).toBe(true)
    expect(canSendGame('Valheim', 'sending')).toBe(false)
  })

  it('não passa do limite em caracteres', () => {
    expect(canSendGame('ã'.repeat(MAX_GAME), 'idle')).toBe(true)
    expect(canSendGame('a'.repeat(MAX_GAME + 1), 'idle')).toBe(false)
  })
})

describe('suggestionError', () => {
  it('no limite de envios mostra a mensagem do servidor, como frase', () => {
    expect(suggestionError(new ApiError(429, 'muitas sugestões, espere um pouco'))).toBe('Muitas sugestões, espere um pouco.')
    expect(suggestionError(new ApiError(429, 'Devagar.'))).toBe('Devagar.')
  })

  it('o resto (rede, erro interno) vira a mensagem padrão', () => {
    expect(suggestionError(new ApiError(500, 'erro interno'))).toBe(SEND_ERROR)
    expect(suggestionError(new TypeError('Failed to fetch'))).toBe(SEND_ERROR)
  })
})

describe('sendResult', () => {
  it('enviou: limpa o campo e marca como enviada', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    expect(await sendResult('Valheim', send)).toEqual({ text: '', status: 'sent', error: null })
    expect(send).toHaveBeenCalledWith('Valheim')
  })

  it('falhou: mantém o texto e mostra o erro', async () => {
    const send = vi.fn().mockRejectedValue(new Error('x'))
    expect(await sendResult('Valheim', send)).toEqual({ status: 'idle', error: SEND_ERROR })
  })
})

describe('suggestionDate', () => {
  it('dia, mês e hora, no formato do Brasil', () => {
    expect(suggestionDate('2026-12-11T13:05:00Z')).toMatch(/^\d{2}\/12(\/2026)?,? \d{2}:05$/)
  })
})
