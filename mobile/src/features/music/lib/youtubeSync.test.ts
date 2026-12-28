import { PLAYER } from './youtubePlayer'
import { PLAY_AHEAD_SEC, syncStep, targetSec } from './youtubeSync'

type Input = Parameters<typeof syncStep>[0]
const step = (over: Partial<Omit<Input, 'view'>> & { view?: Partial<Input['view']> }): ReturnType<typeof syncStep> =>
  syncStep({
    targetSec: 30,
    asked: true,
    sinceSeekMs: 60_000,
    ...over,
    view: { state: PLAYER.playing, time: 30, advancing: true, ...over.view }
  })

describe('sincronia do player', () => {
  it('espera o player responder e a hora de começar', () => {
    expect(step({ asked: false, view: { state: null } }).kind).toBe('none')
    expect(step({ asked: false, targetSec: -2, view: { state: PLAYER.cued, time: 0 } }).kind).toBe('none')
  })

  it('dá o play do começo na hora certa, e do meio para quem entrou depois', () => {
    const cued = { state: PLAYER.cued, time: 0 }
    expect(step({ asked: false, targetSec: -PLAY_AHEAD_SEC, view: cued })).toEqual({ kind: 'play', from: null })
    expect(step({ asked: false, targetSec: 42, view: cued })).toEqual({ kind: 'play', from: 42 + PLAY_AHEAD_SEC })
  })

  it('corrige quem ficou para trás, com descanso entre um ajuste e outro', () => {
    expect(step({ view: { time: 29 } }).kind).toBe('none')
    expect(step({ view: { time: 20 } })).toEqual({ kind: 'seek', to: 30 })
    expect(step({ view: { time: 40 } })).toEqual({ kind: 'seek', to: 30 })
    expect(step({ view: { time: 20 }, sinceSeekMs: 1000 }).kind).toBe('none')
  })

  it('não mexe em quem pausou, está carregando ou vendo um anúncio', () => {
    expect(step({ view: { state: PLAYER.paused, time: 5 } }).kind).toBe('none')
    expect(step({ view: { state: PLAYER.buffering, time: 5 } }).kind).toBe('none')
    expect(step({ view: { time: 5, advancing: false } }).kind).toBe('none')
  })

  it('sabe onde a música está pelo relógio do servidor', () => {
    expect(targetSec(10_000, 500, 12_000)).toBe(2.5)
    expect(targetSec(10_000, 0, 9_000)).toBe(-1)
  })
})
