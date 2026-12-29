import { ApiError } from '../../../shared/api/client'
import { profileSoundDurationError, profileSoundFileError, profileSoundSaveError, profileSoundSrc } from './profileSound'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

describe('sons do perfil', () => {
  it('só toca o endereço que o servidor grava, e do tipo certo', () => {
    expect(profileSoundSrc('entrance', `/api/entrance-sounds/${ID}`, 'https://x.co/api')).toBe(`https://x.co/api/entrance-sounds/${ID}`)
    expect(profileSoundSrc('exit', `/api/entrance-sounds/${ID}`, 'https://x.co/api')).toBeNull()
    expect(profileSoundSrc('entrance', 'https://outro.co/a.mp3', 'https://x.co/api')).toBeNull()
    expect(profileSoundSrc('entrance', null)).toBeNull()
  })

  it('arquivo: só áudio (pelo tipo ou, sem tipo, pela extensão) de até 2 MB', () => {
    expect(profileSoundFileError('exit', { name: 'a.mp3', mimeType: 'audio/mpeg', size: 10 })).toBeNull()
    expect(profileSoundFileError('exit', { name: 'a.OGG', mimeType: '', size: 10 })).toBeNull()
    expect(profileSoundFileError('exit', { name: 'a.mp4', mimeType: 'video/mp4', size: 10 })).toBe('Use um áudio MP3, WAV, OGG, M4A ou WebM.')
    expect(profileSoundFileError('exit', { name: 'a.mp3', mimeType: 'audio/mpeg', size: 2 * 1024 * 1024 + 1 })).toBe('O som de saída pode ter até 2 MB.')
  })

  it('duração de 0,1 a 5 s', () => {
    expect(profileSoundDurationError('live', 5_000)).toBeNull()
    for (const ms of [50, 5_001, null]) expect(profileSoundDurationError('live', ms)).toBe('O som da live precisa ter entre 0,1 s e 5 s.')
  })

  it('erro do servidor vira a regra em português', () => {
    expect(profileSoundSaveError('entrance', new ApiError(413, 'too large'))).toBe('O som de entrada pode ter até 2 MB.')
    expect(profileSoundSaveError('entrance', new Error('x'))).toBe('Não foi possível salvar o som de entrada.')
  })
})
