import { describe, expect, it } from 'vitest'
import { recordingStep } from './keybindRecording'

describe('recordingStep (tecla apertada gravando um atalho do app)', () => {
  it('só modificador: continua esperando', () => {
    expect(recordingStep({ kind: 'pending' })).toEqual({ wait: true })
  })

  it('atalho: termina com ele', () => {
    expect(recordingStep({ kind: 'ok', binding: 'Delete' })).toEqual({ wait: false, binding: 'Delete' })
  })

  it('tecla segurada (repetição): ignora, para não gravar o Enter que abriu a gravação', () => {
    expect(recordingStep({ kind: 'ok', binding: 'Enter' }, true)).toEqual({ wait: true })
  })

  it('Esc: termina sem mudar nada', () => {
    expect(recordingStep({ kind: 'cancel' })).toEqual({ wait: false })
  })

  it('tecla que não vale: termina com o aviso', () => {
    expect(recordingStep({ kind: 'invalid', reason: 'key' })).toEqual({
      wait: false,
      error: 'Essa tecla não pode ser usada em atalho.'
    })
    expect(recordingStep({ kind: 'invalid', reason: 'escape' })).toMatchObject({ wait: false })
  })
})
