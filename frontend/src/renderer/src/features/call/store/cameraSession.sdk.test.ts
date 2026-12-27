import { LocalTrackPublication, Track, type LocalVideoTrack, type Room } from 'livekit-client'
import { describe, expect, it, vi } from 'vitest'

// A câmera com o CallMedia e o SDK de verdade: é ele que não acha, ao despublicar, a faixa
// que ainda está publicando. Só a câmera e o transporte são falsos.

class FakeTrack extends EventTarget {
  kind = 'video'
  id = Math.random().toString(36)
  readyState = 'live'
  enabled = true
  muted = false
  stop(): void {
    this.readyState = 'ended'
  }
  getSettings = (): MediaTrackSettings => ({ width: 1280, height: 720 })
  getConstraints = (): MediaTrackConstraints => ({})
}
vi.stubGlobal('MediaStreamTrack', FakeTrack)
vi.stubGlobal(
  'MediaStream',
  class {
    getTracks = (): [] => []
  }
)
const rtc = vi.hoisted(() => ({ getCameraStream: vi.fn() }))
vi.mock('../lib/rtc', () => rtc)

import { CallMedia } from '../lib/livekit'
import type { CallState } from './callStore'
import { createCamera } from './cameraSession'

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/** A câmera ligada, com a publicação em andamento; `arrive` a deixa terminar. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
async function publishing() {
  const media = new CallMedia({
    onRemoteMedia: () => {},
    onReconnecting: () => {},
    onReconnected: () => {},
    onConnectionLost: () => {},
    onActiveSpeakers: () => {}
  })
  const { room } = Object.assign(media as unknown as { room: Room; connected: boolean }, {
    connected: true
  })
  const me = room.localParticipant
  const { engine } = me as unknown as { engine: { client: object } }
  Object.defineProperty(engine.client, 'currentState', { value: 1 }) // conectado
  const transport = Promise.withResolvers<void>()
  let swapped = Promise.resolve()
  // O que o SDK faz ao terminar de publicar.
  const publish = async (track: LocalVideoTrack): Promise<LocalTrackPublication> => {
    await transport.promise
    const info = { sid: 'TR_1', name: 'camera', source: 1 } // TrackSource.CAMERA
    const publication = new LocalTrackPublication(Track.Kind.Video, info as never, track)
    me.trackPublications.set('TR_1', publication)
    track.sender = { replaceTrack: () => swapped } as unknown as RTCRtpSender
    return publication
  }
  Object.assign(me, { publish })

  /** A próxima câmera que o app abrir. */
  const nextCamera = (): FakeTrack => {
    const track = new FakeTrack()
    rtc.getCameraStream.mockResolvedValue({
      getTracks: () => [track],
      getVideoTracks: () => [track]
    })
    return track
  }
  const track = nextCamera()
  let state = { type: 'channel', status: 'active', callId: 'c1', canStream: true } as CallState
  const camera = createCamera({
    get: () => state,
    set: (update) => (state = { ...state, ...update }),
    media: () => media,
    busy: () => false
  })
  const done = camera.toggle()
  await flush()
  const arrive = (): Promise<void> => {
    transport.resolve()
    return done
  }
  return {
    camera,
    arrive,
    track,
    nextCamera,
    /** Segura a troca do vídeo no transporte até resolver. */
    holdSwap: (until: Promise<void>) => (swapped = until),
    inRoom: () => me.trackPublications.size,
    /** O vídeo que a sala está mandando. */
    sending: () => [...me.trackPublications.values()].map((p) => p.track?.mediaStreamTrack)
  }
}

describe('câmera com o SDK de verdade', () => {
  it('ligada: fica na sala', async () => {
    const { arrive, inRoom } = await publishing()
    await arrive()
    expect(inRoom()).toBe(1)
  })

  it('regressão: desligada antes de terminar de publicar, não sobra na sala', async () => {
    const { camera, arrive, track, inRoom } = await publishing()
    await camera.toggle()
    await flush()
    expect(track.readyState).toBe('ended')
    await arrive()
    expect(inRoom()).toBe(0)
  })

  it('trocar de aparelho manda a câmera nova', async () => {
    const { camera, arrive, track, nextCamera, sending } = await publishing()
    await arrive()
    const next = nextCamera()
    await camera.setDevice('cam-2')
    expect(sending()).toEqual([next])
    expect([track.readyState, next.readyState]).toEqual(['ended', 'live'])
  })

  it('regressão: trocar de aparelho enquanto publica também manda a câmera nova', async () => {
    const { camera, arrive, nextCamera, sending } = await publishing()
    const next = nextCamera()
    const swap = camera.setDevice('cam-2')
    await flush()
    await arrive()
    await swap
    expect(sending()).toEqual([next])
    expect(next.readyState).toBe('live')
  })

  it.each([0, 1, 2, 3, 4, 5, 6, 8, 10])(
    'regressão: desligar no meio da troca não deixa nada na sala (%i passos depois)',
    async (steps) => {
      const { camera, arrive, track, nextCamera, holdSwap, inRoom } = await publishing()
      await arrive()
      const next = nextCamera()
      const transport = Promise.withResolvers<void>()
      holdSwap(transport.promise)
      const swap = camera.setDevice('cam-2')
      await flush()
      transport.resolve()
      for (let i = 0; i < steps; i++) await Promise.resolve()
      await camera.toggle()
      await swap
      await flush()
      expect(inRoom()).toBe(0)
      expect([track.readyState, next.readyState]).toEqual(['ended', 'ended'])
    }
  )
})
