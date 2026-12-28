import { SOUNDS, type SoundName } from './soundNotes'
import { createSoundPlayer, type SoundHandle, type SoundSource } from './soundPlayer'

const notes = (name: SoundName, gain = 1): SoundSource => ({ key: name, notes: SOUNDS[name], gain })

const handle = (): jest.Mocked<SoundHandle> => ({ seekTo: jest.fn(), play: jest.fn(), pause: jest.fn() })

describe('createSoundPlayer', () => {
  it('sintetiza uma vez, volta ao início e toca; o segundo toque reaproveita o player', () => {
    const player = handle()
    const make = jest.fn().mockReturnValue(player)
    const { play } = createSoundPlayer(make)
    play(notes('mute'))
    play(notes('mute'))
    expect(make).toHaveBeenCalledTimes(1)
    expect(make).toHaveBeenCalledWith(expect.stringMatching(/^data:audio\/wav;base64,/))
    expect(player.seekTo).toHaveBeenCalledWith(0)
    expect(player.play).toHaveBeenCalledTimes(2)
  })

  it('cada som tem o seu player', () => {
    const make = jest.fn().mockImplementation(handle)
    const { play } = createSoundPlayer(make)
    play(notes('mute'))
    play(notes('unmute'))
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('áudio próprio toca do endereço, no volume escolhido (até 100%)', () => {
    const player = handle()
    const make = jest.fn().mockReturnValue(player)
    createSoundPlayer(make).play({ key: 'meu', uri: 'https://s/som', gain: 1.5 })
    expect(make).toHaveBeenCalledWith('https://s/som')
    expect(player.volume).toBe(1)
  })

  it('volume acima ou abaixo do normal muda as notas sintetizadas', () => {
    const make = jest.fn().mockImplementation(handle)
    createSoundPlayer(make).play(notes('mute'))
    createSoundPlayer(make).play(notes('mute', 0.5))
    expect(make.mock.calls[0][0]).not.toBe(make.mock.calls[1][0])
  })

  it('parar cala só o som pedido, e parar o que nunca tocou não faz nada', () => {
    const players = [handle(), handle()]
    const make = jest.fn().mockReturnValueOnce(players[0]).mockReturnValueOnce(players[1])
    const { play, stop } = createSoundPlayer(make)
    play(notes('ring'))
    play(notes('mute'))
    stop(notes('ring'))
    stop(notes('join'))
    expect(players[0]!.pause).toHaveBeenCalledTimes(1)
    expect(players[1]!.pause).not.toHaveBeenCalled()
  })

  it('falha do áudio não lança', () => {
    const { play } = createSoundPlayer(() => {
      throw new Error('sem áudio')
    })
    expect(() => play(notes('join'))).not.toThrow()
  })
})
