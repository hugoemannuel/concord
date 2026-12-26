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
  // O que o SDK faz ao terminar de publicar.
  const publish = async (track: LocalVideoTrack): Promise<LocalTrackPublication> => {
    await transport.promise
    const info = { sid: 'TR_1', name: 'camera' }
    const publication = new LocalTrackPublication(Track.Kind.Video, info as never, track)
    me.trackPublications.set('TR_1', publication)
    return publication
  }
  Object.assign(me, { publish })

  const track = new FakeTrack()
  rtc.getCameraStream.mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] })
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
  return { camera, arrive, track, inRoom: () => me.trackPublications.size }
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
})
