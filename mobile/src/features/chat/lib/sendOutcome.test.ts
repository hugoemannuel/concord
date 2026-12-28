import { ApiError } from '../../../shared/api/client'
import { sendNotice, sendOutcomeOf } from './sendOutcome'

describe('resultado do envio', () => {
  it('traduz o erro do servidor', () => {
    expect(sendOutcomeOf(new ApiError(403, 'no'))).toBe('forbidden')
    expect(sendOutcomeOf(new ApiError(429, 'slow', 'slowmode', { retry_after: 12 }))).toEqual({ slowmode: 12 })
    expect(sendOutcomeOf(new ApiError(429, 'slow', 'slowmode'))).toEqual({ slowmode: 1 })
    expect(sendOutcomeOf(new ApiError(500, 'caiu'))).toBe('error')
    expect(sendOutcomeOf(new Error('x'))).toBe('error')
    expect(sendOutcomeOf(new ApiError(400, 'invalid attachment'))).toEqual({ notice: 'Um dos arquivos expirou; anexe de novo.' })
    expect(sendOutcomeOf(new ApiError(403, 'x', 'blocked'))).toEqual({ notice: 'Você não pode enviar mensagens para essa pessoa.' })
    expect(sendOutcomeOf(new ApiError(429, 'x', 'tts_cooldown', { retry_after: 4 }))).toEqual({ notice: 'Espere 4 s para mandar outra mensagem TTS.' })
  })

  it('a rede falhou: diz por quê, porque vale tentar de novo', () => {
    expect(sendOutcomeOf(new TypeError('Network request failed'))).toBe('no-connection')
    expect(sendOutcomeOf(new ApiError(0, 'timeout'))).toBe('no-answer')
    expect(sendOutcomeOf(new ApiError(503, 'x'))).toBe('restarting')
    expect(sendNotice('no-connection')).toBe('Não foi possível enviar. Tente de novo.')
  })

  it('escolhe o aviso embaixo do campo', () => {
    expect(sendNotice('ok')).toBeNull()
    expect(sendNotice('empty')).toBeNull()
    expect(sendNotice('kept')).toBeNull()
    expect(sendNotice({ notice: 'Motivo.' })).toBe('Motivo.')
    expect(sendNotice({ slowmode: 12 })).toBe('Modo lento: aguarde 12 s para mandar outra mensagem.')
    expect(sendNotice('forbidden', 'Sem permissão.')).toBe('Sem permissão.')
    expect(sendNotice('forbidden')).toBe('Não foi possível enviar. Tente de novo.')
    expect(sendNotice('error', 'Sem permissão.')).toBe('Não foi possível enviar. Tente de novo.')
  })
})
