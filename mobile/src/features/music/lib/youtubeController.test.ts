import { YouTubeController } from './youtubeController'
import { PLAYER } from './youtubePlayer'

function setup(target = 0) {
  const at = { now: 0, target }
  const sent: string[] = []
  const blocked: boolean[] = []
  const controller = new YouTubeController({
    post: (raw) => {
      const m = JSON.parse(raw) as { event: string; func?: string; args?: unknown[] }
      sent.push(m.func ? `${m.func}(${(m.args ?? []).join(',')})` : m.event)
    },
    now: () => at.now,
    targetSec: () => at.target,
    onBlocked: (b) => blocked.push(b)
  })
  const take = (): string[] => sent.splice(0)
  return { at, controller, blocked, take }
}

describe('YouTubeController', () => {
  it('chama o player até ele responder e só dá o play quando a música começa', () => {
    const { at, controller, take } = setup(-3)
    controller.tick()
    controller.tick()
    expect(take()).toEqual(['listening', 'listening'])
    controller.receive({ state: PLAYER.cued, time: 0 })
    controller.tick()
    expect(take()).toEqual([])
    at.target = -0.9
    controller.tick()
    controller.tick()
    expect(take()).toEqual(['playVideo()'])
  })

  it('quem entra no meio começa no ponto dos outros', () => {
    const { controller, take } = setup(90)
    controller.receive({ state: PLAYER.unstarted, time: 0 })
    controller.tick()
    expect(take()).toEqual(['seekTo(91,true)', 'playVideo()'])
  })

  it('pede o play de novo se o player ficou parado, mas não se a pessoa pausou', () => {
    const { at, controller, take } = setup(0)
    controller.receive({ state: PLAYER.cued, time: 0 })
    controller.tick()
    take()
    at.now = 4000
    at.target = 4
    controller.tick()
    expect(take()).toEqual([])
    at.now = 5000
    at.target = 5
    controller.tick()
    expect(take()).toEqual(['seekTo(6,true)', 'playVideo()'])
    controller.receive({ state: PLAYER.paused, time: 6 })
    at.now = 20_000
    controller.tick()
    expect(take()).toEqual([])
  })

  it('depois do anúncio volta para o ponto da música', () => {
    const { at, controller, take } = setup(0)
    controller.receive({ state: PLAYER.cued, time: 0 })
    controller.tick()
    take()
    // Anúncio: o player diz que toca, mas o tempo da música não anda.
    at.now = 20_000
    at.target = 20
    controller.receive({ state: PLAYER.playing, time: 0 })
    controller.tick()
    expect(take()).toEqual([])
    controller.receive({ time: 0.5 })
    controller.tick()
    expect(take()).toEqual(['seekTo(20,true)'])
  })

  it('manda o volume quando o player responde e só quando muda', () => {
    const { controller, take } = setup(-3)
    controller.setVolume(40)
    expect(take()).toEqual([])
    controller.receive({ state: PLAYER.cued })
    controller.receive({ state: PLAYER.cued })
    expect(take()).toEqual(['setVolume(40)'])
    controller.setVolume(0)
    expect(take()).toEqual(['setVolume(0)', 'mute()'])
    controller.setVolume(80)
    expect(take()).toEqual(['setVolume(80)', 'unMute()'])
  })

  it('avisa quando o navegador segura o play e quando a música enfim toca', () => {
    const { controller, blocked } = setup()
    controller.receive({ blocked: true })
    controller.receive({ state: PLAYER.playing, time: 1 })
    expect(blocked).toEqual([true, false])
  })

  it('sai da tela pausando e volta no ponto dos outros', () => {
    const { at, controller, take } = setup(0)
    controller.leaveScreen()
    expect(take()).toEqual([])
    controller.receive({ state: PLAYER.cued, time: 0 })
    controller.tick()
    take()
    controller.leaveScreen()
    expect(take()).toEqual(['pauseVideo()'])
    controller.receive({ state: PLAYER.paused, time: 3 })
    at.target = 60
    controller.returnToScreen()
    controller.tick()
    expect(take()).toEqual(['seekTo(61,true)', 'playVideo()'])
  })
})
