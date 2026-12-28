import { parseTTSCommand, ttsErrorMessage } from './ttsCommand'

describe('/tts', () => {
  it('só é o comando no começo e como palavra inteira', () => {
    expect(parseTTSCommand(' /tts  oi gente ')).toBe('oi gente')
    expect(parseTTSCommand('/TTS oi')).toBe('oi')
    expect(parseTTSCommand('/tts')).toBe('')
    expect(parseTTSCommand('/ttsx oi')).toBeNull()
    expect(parseTTSCommand('oi /tts')).toBeNull()
  })

  it('explica as recusas do /tts', () => {
    expect(ttsErrorMessage('tts_cooldown', { retry_after: 7 })).toBe('Espere 7 s para mandar outra mensagem TTS.')
    expect(ttsErrorMessage('tts_too_long', {})).toBe('A mensagem TTS pode ter no máximo 200 caracteres.')
    expect(ttsErrorMessage('content_required', {})).toBe('Escreva o que falar depois de /tts.')
    expect(ttsErrorMessage('slowmode', {})).toBeNull()
  })
})
