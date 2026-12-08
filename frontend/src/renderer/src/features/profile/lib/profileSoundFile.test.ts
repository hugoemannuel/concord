import { describe, expect, it } from 'vitest'
import {
  MAX_PROFILE_SOUND_BYTES,
  profileSoundDurationError,
  profileSoundFileError,
  profileSoundSaveError,
  profileSoundStatus
} from './profileSoundFile'

const file = (size: number, type = 'audio/mpeg', name = 'oi.mp3'): File => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('profileSoundFileError', () => {
  it('aceita áudio pequeno (pelo tipo ou, sem tipo, pela extensão)', () => {
    expect(profileSoundFileError('entrance', file(1000))).toBeNull()
    expect(profileSoundFileError('entrance', file(1000, 'audio/ogg', 'a.ogg'))).toBeNull()
    expect(profileSoundFileError('entrance', file(1000, '', 'a.m4a'))).toBeNull()
  })

  it('recusa o que não é áudio e o que passa de 2 MB', () => {
    expect(profileSoundFileError('entrance', file(1000, 'image/png', 'a.png'))).toBe(
      'Use um áudio MP3, WAV, OGG, M4A ou WebM.'
    )
    expect(profileSoundFileError('entrance', file(MAX_PROFILE_SOUND_BYTES + 1))).toBe(
      'O som de entrada pode ter até 2 MB.'
    )
  })
})

describe('profileSoundDurationError', () => {
  it('entre 0,1 s e 5 s', () => {
    expect(profileSoundDurationError('entrance', 100)).toBeNull()
    expect(profileSoundDurationError('entrance', 5000)).toBeNull()
    for (const ms of [null, 0, 99, 5001, Number.NaN]) {
      expect(profileSoundDurationError('entrance', ms)).toBe(
        'O som de entrada precisa ter entre 0,1 s e 5 s.'
      )
    }
  })
})

describe('profileSoundSaveError', () => {
  it('status conhecido do servidor vira a regra em português', () => {
    expect(profileSoundSaveError('entrance', new Error('file too large'), 413)).toBe(
      'O som de entrada pode ter até 2 MB.'
    )
    expect(profileSoundSaveError('entrance', new Error('x'), 507)).toBe(
      'O servidor está sem espaço agora. Tente mais tarde.'
    )
  })

  it('o resto usa a mensagem do erro ou uma genérica', () => {
    expect(profileSoundSaveError('entrance', new Error('Sem conexão com o servidor'), 0)).toBe(
      'Sem conexão com o servidor'
    )
    expect(profileSoundSaveError('entrance', '?')).toBe('Não foi possível salvar o som de entrada.')
  })
})

describe('som de saída', () => {
  it('as mensagens falam do som de saída', () => {
    expect(profileSoundFileError('exit', file(MAX_PROFILE_SOUND_BYTES + 1))).toBe(
      'O som de saída pode ter até 2 MB.'
    )
    expect(profileSoundDurationError('exit', 9000)).toBe(
      'O som de saída precisa ter entre 0,1 s e 5 s.'
    )
    expect(profileSoundSaveError('exit', new Error('x'), 400)).toBe(
      'O som de saída precisa ter entre 0,1 s e 5 s.'
    )
    expect(profileSoundSaveError('exit', '?')).toBe('Não foi possível salvar o som de saída.')
  })
})

describe('som da live', () => {
  it('as mensagens falam do som da live', () => {
    expect(profileSoundFileError('live', file(MAX_PROFILE_SOUND_BYTES + 1))).toBe(
      'O som da live pode ter até 2 MB.'
    )
    expect(profileSoundDurationError('live', 9000)).toBe(
      'O som da live precisa ter entre 0,1 s e 5 s.'
    )
    expect(profileSoundSaveError('live', '?')).toBe('Não foi possível salvar o som da live.')
  })
})

describe('profileSoundStatus', () => {
  it('enviando/removendo primeiro; depois se o som é seu ou o padrão', () => {
    expect(profileSoundStatus('upload', null)).toBe('Enviando…')
    expect(profileSoundStatus('remove', '/x')).toBe('Removendo…')
    expect(profileSoundStatus(null, '/x')).toBe('Usando o seu som.')
    expect(profileSoundStatus(null, null)).toBe('Usando o som padrão.')
  })
})
