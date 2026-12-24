import { createAudioPlayer } from 'expo-audio'
import { readSoundDuration, soundFileError, soundNameFromFile } from './soundUpload'

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn() }))

describe('envio de som', () => {
  it('confere tamanho e duração', () => {
    expect(soundFileError({ size: 1000 }, 3000)).toBeNull()
    expect(soundFileError({ size: 6 * 1024 * 1024 }, 3000)).toBe('O arquivo excede o limite de 5 MB.')
    expect(soundFileError({ size: 1000 }, 16_000)).toContain('entre 0,1s e 15s')
    expect(soundFileError({ size: 1000 }, 0)).toContain('entre 0,1s e 15s')
  })

  it('sugere o nome do arquivo, sem a extensão', () => {
    expect(soundNameFromFile('corneta.final.mp3')).toBe('corneta.final')
  })

  it('lê a duração quando o áudio abre, e solta o tocador', async () => {
    const player = { duration: 0, remove: jest.fn() }
    jest.mocked(createAudioPlayer).mockReturnValue(player as never)
    const reading = readSoundDuration({ uri: 'file://a.mp3' })
    player.duration = 1.5
    expect(await reading).toBe(1500)
    expect(player.remove).toHaveBeenCalled()
  })
})
