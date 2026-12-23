import { createFestaSom, type Player } from './festaSom'

function setup(kind: 'natal' | 'ano_novo', muted = false) {
  const made: jest.Mocked<Player>[] = []
  const make = () => {
    const player = { volume: 1, play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), remove: jest.fn() }
    made.push(player)
    return player
  }
  return { som: createFestaSom(kind, () => muted, make), made }
}
const plays = (made: jest.Mocked<Player>[]) => made.reduce((n, p) => n + p.play.mock.calls.length, 0)

describe('sons da festa', () => {
  beforeEach(() => jest.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => jest.useRealTimers())

  it('música, estouros em poucos tocadores e tudo solto no fim', () => {
    const { som, made } = setup('natal')
    som.music()
    expect(made[0].play).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 6; i++) {
      som.burst()
      jest.advanceTimersByTime(200)
    }
    expect(made).toHaveLength(4)
    expect(plays(made)).toBe(7)
    // Dois estouros quase juntos soam como um.
    som.burst()
    som.burst()
    expect(plays(made)).toBe(8)
    som.stop()
    made.forEach((p) => expect(p.remove).toHaveBeenCalledTimes(1))
  })

  it('no meio de uma chamada fica mudo', () => {
    const { som, made } = setup('ano_novo', true)
    som.music()
    som.burst()
    som.tick()
    expect(plays(made)).toBe(0)
  })

  it('sem áudio no aparelho a cena segue', () => {
    const som = createFestaSom('natal', () => false, () => {
      throw new Error('sem decodificador')
    })
    expect(() => {
      som.music()
      som.burst()
      som.tick()
      som.stop()
    }).not.toThrow()
  })
})
