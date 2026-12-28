import { alignVideo, videoSyncAction, videoTargetSec, type SyncedPlayer } from './musicVideo'

it('o vídeo segue o relógio do servidor, com o atraso do áudio da chamada', () => {
  expect(videoTargetSec(10_000, 500, 20_000)).toBe(10.25)
})

it('alinhado não mexe; pouco fora acelera ou freia; muito fora pula', () => {
  expect(videoSyncAction(10, 10.05)).toEqual({ kind: 'none' })
  expect(videoSyncAction(10, 10.5)).toEqual({ kind: 'rate', rate: 1.05 })
  expect(videoSyncAction(10, 9.5)).toEqual({ kind: 'rate', rate: 0.95 })
  expect(videoSyncAction(10, 40)).toEqual({ kind: 'seek', to: 40 })
})

describe('alignVideo', () => {
  const player = (over: Partial<SyncedPlayer> = {}): SyncedPlayer => ({ status: 'readyToPlay', playing: true, currentTime: 10, playbackRate: 1.05, play: jest.fn(), ...over })

  it('ainda carregando, não mexe', () => {
    const loading = player({ status: 'loading', playing: false })
    alignVideo(loading, 50)
    expect(loading).toMatchObject({ currentTime: 10, playbackRate: 1.05 })
    expect(loading.play).not.toHaveBeenCalled()
  })

  it('acerta a velocidade ou pula, e volta a tocar se parou', () => {
    const late = player()
    alignVideo(late, 10.5)
    expect(late).toMatchObject({ currentTime: 10, playbackRate: 1.05 })
    const far = player({ playing: false })
    alignVideo(far, 40)
    expect(far).toMatchObject({ currentTime: 40, playbackRate: 1 })
    expect(far.play).toHaveBeenCalled()
  })

  it('a música ainda não começou: não pula para antes do início', () => {
    const early = player()
    alignVideo(early, -5)
    expect(early).toMatchObject({ currentTime: 10, playbackRate: 1 })
  })
})
