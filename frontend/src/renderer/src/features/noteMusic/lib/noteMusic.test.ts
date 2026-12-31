import { describe, expect, it } from 'vitest'
import {
  canSaveDraft,
  clock,
  draftErrors,
  fitRange,
  MAX_SONG_BYTES,
  musicTitleError,
  noteMusicSaveError,
  noteMusicSrc,
  songDurationError,
  songFileError,
  suggestedTitle
} from './noteMusic'

const CLIP = '/api/note-music/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'

describe('noteMusicSrc', () => {
  it('só o caminho que o backend grava', () => {
    expect(noteMusicSrc(CLIP, 'https://salinha.app/api')).toBe(`https://salinha.app${CLIP}`)
    expect(noteMusicSrc(CLIP, '/api')).toBe(CLIP)
    for (const url of [null, undefined, '', 'https://evil.example/a.mp3', `${CLIP}?x`, '/api/users/me']) {
      expect(noteMusicSrc(url, '/api')).toBeNull()
    }
  })
})

describe('arquivo escolhido', () => {
  it('aceita áudio pelo tipo ou, sem tipo, pela extensão', () => {
    expect(songFileError({ name: 'a', type: 'audio/flac', size: 1 })).toBeNull()
    expect(songFileError({ name: 'a.M4A', type: '', size: 1 })).toBeNull()
    // Alguns sistemas dão estes tipos a música em OGG e em contêiner MP4.
    for (const type of ['application/ogg', 'video/mp4', 'video/webm']) expect(songFileError({ name: 'a', type, size: 1 })).toBeNull()
    expect(songFileError({ name: 'a.mkv', type: 'video/x-matroska', size: 1 })).toContain('áudio')
    expect(songFileError({ name: 'a.mp3', type: 'image/png', size: 1 })).toContain('áudio')
    expect(songFileError({ name: 'a.txt', type: '', size: 1 })).toContain('áudio')
    expect(songFileError({ name: 'a.wav', type: 'audio/wav', size: MAX_SONG_BYTES + 1 })).toContain('50 MB')
  })

  it('confere a duração', () => {
    expect(songDurationError(180_000)).toBeNull()
    expect(songDurationError(undefined)).toContain('abrir')
    expect(songDurationError(500)).toContain('1 segundo')
    expect(songDurationError(16 * 60_000)).toContain('15 minutos')
  })
})

describe('nome da música', () => {
  it('sugere o dos metadados ou o do arquivo, no limite', () => {
    expect(suggestedTitle(' Evidências ', 'x.mp3')).toBe('Evidências')
    expect(suggestedTitle(null, 'minha_musica.final.mp3')).toBe('minha musica.final')
    expect(suggestedTitle(null, `${'a'.repeat(100)}.mp3`)).toHaveLength(80)
  })

  it('confere o nome', () => {
    expect(musicTitleError('ok')).toBeNull()
    expect(musicTitleError('  ')).toBe('Dê um nome à música.')
    expect(musicTitleError('a'.repeat(81))).toBe('Até 80 caracteres.')
    expect(musicTitleError('a\u202eb')).toContain('invisíveis')
  })
})

describe('rascunho', () => {
  it('sem música, o nome vazio ainda não é erro, mas não dá para salvar', () => {
    const errors = draftErrors(false, '', 'oi')
    expect(errors).toEqual({ title: null, text: null })
    expect(canSaveDraft(false, errors, false)).toBe(false)
  })

  it('com música, salva se nome e nota estão certos e nada está em andamento', () => {
    const ok = draftErrors(true, 'Uma', '')
    expect(canSaveDraft(true, ok, false)).toBe(true)
    expect(canSaveDraft(true, ok, true)).toBe(false)
    expect(canSaveDraft(true, draftErrors(true, ' ', ''), false)).toBe(false)
    const long = draftErrors(true, 'Uma', 'x'.repeat(129))
    expect(long.text).toBe('Até 128 caracteres.')
    expect(canSaveDraft(true, long, false)).toBe(false)
  })
})

describe('trecho', () => {
  it('cabe na música e fica entre 1 e 30 s', () => {
    expect(fitRange({ startMs: 0, lengthMs: 90_000 }, 200_000)).toEqual({ startMs: 0, lengthMs: 30_000 })
    expect(fitRange({ startMs: 199_000, lengthMs: 30_000 }, 200_000)).toEqual({ startMs: 170_000, lengthMs: 30_000 })
    expect(fitRange({ startMs: -5, lengthMs: 0 }, 200_000)).toEqual({ startMs: 0, lengthMs: 1_000 })
    expect(fitRange({ startMs: 900, lengthMs: 30_000 }, 8_400.7)).toEqual({ startMs: 0, lengthMs: 8_400 })
  })

  it('mostra minutos e segundos', () => {
    expect(clock(65_900)).toBe('1:05')
    expect(clock(9_000)).toBe('0:09')
  })
})

it('traduz a recusa do servidor', () => {
  expect(noteMusicSaveError({ status: 413 })).toContain('grande demais')
  expect(noteMusicSaveError({ status: 500 })).toBe('Não foi possível salvar a música.')
  expect(noteMusicSaveError(new Error('x'))).toBe('Não foi possível salvar a música.')
})
