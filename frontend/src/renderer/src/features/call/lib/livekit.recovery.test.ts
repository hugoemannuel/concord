import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A imagem da live volta sozinha (ADR 0139), visto pela CallMedia: os eventos da sala chegam à
// recepção e o que ela segura chega à tela, e o que desliguei com a conexão sendo refeita não
// volta. As decisões estão no screenReception, no micPublisher e no streamUnpublisher.

const lk = vi.hoisted(() => {
  type Listener = (...args: unknown[]) => void
  class FakeRoom {
    state = 'connected'
    remoteParticipants = new Map<string, unknown>()
    listeners = new Map<string, Listener>()
    localParticipant = {
      getTrackPublication: vi.fn((): unknown => undefined),
      publishTrack: vi.fn(async (): Promise<unknown> => ({ mute: async () => {} })),
      unpublishTrack: vi.fn(async () => {})
    }
    connect = async (): Promise<void> => {}
    registerRpcMethod = vi.fn()
    simulateScenario = vi.fn(async () => {})
    disconnect = vi.fn(async () => {})
    on(event: string, listener: Listener): this {
      this.listeners.set(event, listener)
      return this
    }
    emit(event: string, ...args: unknown[]): void {
      this.listeners.get(event)?.(...args)
    }
  }
  return { FakeRoom, rooms: [] as FakeRoom[] }
})

vi.mock('livekit-client', () => ({
  Room: class extends lk.FakeRoom {
    constructor() {
      super()
      lk.rooms.push(this)
    }
  },
  RoomEvent: new Proxy({}, { get: (_, key) => key }),
  ConnectionState: { Connected: 'connected' },
  DisconnectReason: {},
  AudioPresets: { musicHighQualityStereo: {} },
  BackupCodecPolicy: {},
  Track: { Source: { Microphone: 'microphone', Camera: 'camera', ScreenShare: 'screen_share' } },
  VideoPreset: class {},
  VideoQuality: {},
  ScreenSharePresets: {},
  RpcError: class extends Error {}
}))

import { setHevcDropped } from './hevcReceive'
import { CallMedia, type RemoteMedia } from './livekit'
import { RECEIVE_TICK_MS } from './screenReceiveWatch'

const NULL_DECODER = 'NullVideoDecoder (fallback from: ExternalDecoder (D3D11VideoDecoder))'

/** A live da Bia em H.265; `decoder`: quem decodifica aqui (`dead` = nada sai). */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function liveOfBia(decoder: { dead: boolean; name?: string }) {
  let reads = 0
  let decoded = 0
  const stats = async (): Promise<unknown> => {
    reads++
    if (!decoder.dead) decoded += 120
    const inbound = {
      type: 'inbound-rtp',
      kind: 'video',
      codecId: 'c',
      timestamp: Date.now(),
      framesReceived: reads * 120,
      framesDecoded: decoded,
      decoderImplementation: decoder.dead ? (decoder.name ?? NULL_DECODER) : 'ExternalDecoder'
    }
    return new Map<string, object>([
      ['c', { type: 'codec', mimeType: 'video/H265' }],
      ['i', inbound]
    ])
  }
  const track = { kind: 'video', mediaStreamTrack: { id: 'v' }, getRTCStatsReport: stats }
  const publication = {
    source: 'screen_share',
    kind: 'video',
    isDesired: false,
    isEnabled: true,
    isMuted: false,
    isSubscribed: false,
    track: undefined as typeof track | undefined,
    setSubscribed(on: boolean) {
      publication.isDesired = on
      if (on) Object.assign(publication, { track, isSubscribed: true })
    },
    setEnabled: () => {}
  }
  const bia = { identity: 'bia', name: 'Bia', trackPublications: new Map([['s', publication]]) }
  return { bia, publication }
}

let emitted: RemoteMedia[]

function open(): { media: CallMedia; room: InstanceType<typeof lk.FakeRoom> } {
  const media = new CallMedia({
    onRemoteMedia: (remote) => emitted.push(remote),
    onConnectionLost: () => {},
    onReconnecting: () => {},
    onReconnected: () => {},
    onActiveSpeakers: () => {}
  })
  return { media, room: lk.rooms[lk.rooms.length - 1] }
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function watching(decoder: { dead: boolean; name?: string }) {
  const { media, room } = open()
  const live = liveOfBia(decoder)
  room.remoteParticipants.set('bia', live.bia)
  media.setWatchedScreens(['bia'])
  room.emit('TrackSubscribed')
  return { media, room, ...live }
}

const ticks = (n: number): Promise<unknown> => vi.advanceTimersByTimeAsync(RECEIVE_TICK_MS * n)
/** O servidor confirmou a saída: a faixa some da publicação e o SDK avisa. */
async function serverRemoves({ room, publication, bia }: ReturnType<typeof watching>): Promise<void> {
  Object.assign(publication, { track: undefined, isSubscribed: false })
  room.emit('TrackUnsubscribed', {}, publication, bia)
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  emitted = []
  vi.stubGlobal(
    'MediaStream',
    class {
      constructor(readonly tracks: unknown[]) {}
    }
  )
})
afterEach(() => {
  setHevcDropped(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('CallMedia — a imagem da live volta sozinha', () => {
  it('o servidor tirou a faixa parada: assina de novo na hora, sem esperar o prazo', async () => {
    const decoder = { dead: false }
    const call = watching(decoder)
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    expect(call.publication.isDesired).toBe(false)
    await serverRemoves(call)
    expect(call.publication.isDesired).toBe(true)
    call.media.disconnect()
  })

  it('enquanto a assinatura é refeita a tela segue com a live no lugar', async () => {
    const decoder = { dead: false }
    const call = watching(decoder)
    await ticks(3)
    const before = emitted.at(-1)?.screenStreams.bia
    expect(before).toBeDefined()
    decoder.dead = true
    await ticks(1)
    // A faixa sai, e a nova demora: a emissão desse meio-tempo ainda traz a live.
    call.publication.setSubscribed = (on) => void (call.publication.isDesired = on)
    await serverRemoves(call)
    expect(emitted.at(-1)?.screenStreams.bia).toBe(before)
    call.media.disconnect()
  })

  it('a conexão refeita volta a cuidar das lives', async () => {
    const call = watching({ dead: true, name: 'NullVideoDecoder' })
    await ticks(2)
    expect(call.room.simulateScenario).toHaveBeenCalledTimes(1)
    // Continua em H.265 e parada: durante a troca ninguém mexe nela.
    await ticks(5)
    expect(call.publication.isDesired).toBe(true)
    call.room.emit('Reconnected')
    await ticks(1)
    expect(call.publication.isDesired).toBe(false)
    call.media.disconnect()
  })

  it('abrir a chamada já vale para a oferta: quem não abre H.265 não o anuncia', () => {
    const setCodecPreferences = vi.fn()
    class FakePeerConnection {
      addTransceiver(): object {
        return { setCodecPreferences }
      }
    }
    const codecs = [{ mimeType: 'video/H264' }, { mimeType: 'video/H265' }]
    vi.stubGlobal('RTCPeerConnection', FakePeerConnection)
    vi.stubGlobal('RTCRtpSender', { getCapabilities: () => ({ codecs }) })
    setHevcDropped(true)
    const { media } = watching({ dead: false })
    const connection = new FakePeerConnection() as unknown as RTCPeerConnection
    connection.addTransceiver('video')
    expect(setCodecPreferences).toHaveBeenCalledWith([codecs[0]])
    media.disconnect()
  })
})

describe('CallMedia — desligar enquanto a conexão é refeita', () => {
  const copy = { enabled: true, stop: vi.fn() }
  const mic = { clone: () => copy } as unknown as MediaStreamTrack

  it('regressão: o microfone trocado nesse intervalo entra quando o SDK publica de novo', async () => {
    const { media, room } = open()
    const track = { replaceTrack: vi.fn(async () => {}) }
    room.localParticipant.publishTrack.mockResolvedValueOnce({ track })
    await media.connect('ws://sala', 'token', mic, false)
    const next = { stop: vi.fn() }
    await media.replaceMic({ clone: () => next } as unknown as MediaStreamTrack)
    expect(track.replaceTrack).not.toHaveBeenCalled()
    room.localParticipant.getTrackPublication.mockReturnValue({ track })
    room.emit('LocalTrackPublished', { track })
    await vi.advanceTimersByTimeAsync(0)
    expect(track.replaceTrack).toHaveBeenCalledWith(next, true)
    media.disconnect()
  })

  it('regressão: a câmera desligada nesse intervalo não volta para a sala', async () => {
    const { media, room } = open()
    await media.connect('ws://sala', 'token', mic, true)
    const camera = { id: 'camera' } as unknown as MediaStreamTrack
    await media.unpublish({ getTracks: () => [camera] } as unknown as MediaStream)
    room.localParticipant.unpublishTrack.mockClear()
    room.emit('LocalTrackPublished', { track: { mediaStreamTrack: camera } })
    await vi.advanceTimersByTimeAsync(0)
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledWith(camera, true)
    media.disconnect()
  })
})
