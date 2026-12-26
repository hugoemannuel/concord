import { LocalTrackPublication, LocalVideoTrack, Track, type Room } from 'livekit-client'
import { describe, expect, it, vi } from 'vitest'

// O SDK de verdade: é ele que abre a reserva sobre uma cópia da captura. Só o transporte e
// as tracks do navegador são falsos.

class FakeTrack extends EventTarget {
  kind = 'video'
  id = Math.random().toString(36)
  readyState = 'live'
  enabled = true
  muted = false
  contentHint = ''
  copies: FakeTrack[] = []
  clone(): FakeTrack {
    const copy = new FakeTrack()
    this.copies.push(copy)
    return copy
  }
  stop(): void {
    this.readyState = 'ended'
  }
  getSettings = (): MediaTrackSettings => ({ width: 1920, height: 1080 })
  getConstraints = (): MediaTrackConstraints => ({})
}
vi.stubGlobal('MediaStreamTrack', FakeTrack)
vi.stubGlobal(
  'MediaStream',
  class {
    getTracks = (): [] => []
  }
)

import { CallMedia } from './livekit'
import { tuneScreenBackup } from './screenBackup'
import { releaseMediaStream } from './screenCleanup'

const sender = {
  getParameters: () => ({ encodings: [] }),
  setParameters: async () => {},
  replaceTrack: async () => {}
} as unknown as RTCRtpSender

/** A minha live no ar, com a reserva aberta. `answers`: a sala responde à negociação. */
function onAir(answers = true): {
  media: CallMedia
  room: Room
  publication: LocalTrackPublication
  stream: MediaStream
  states: () => string[]
} {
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
  const captured = new FakeTrack()
  const track = new LocalVideoTrack(captured as unknown as MediaStreamTrack, undefined, true)
  track.source = Track.Source.ScreenShare
  track.sender = sender
  const publication = new LocalTrackPublication(
    Track.Kind.Video,
    { sid: 'TR_1', name: 'screen' } as never,
    track
  )
  const me = room.localParticipant
  // O que `connect` liga: os eventos do participante chegam à sala.
  ;(room as unknown as { setupLocalParticipantEvents: () => void }).setupLocalParticipantEvents()
  me.trackPublications.set('TR_1', publication)
  me.videoTrackPublications.set('TR_1', publication)
  tuneScreenBackup(track)
  track.addSimulcastTrack('h264')!.sender = sender
  Object.defineProperty((me as unknown as { engine: object }).engine, 'pcManager', {
    value: { currentState: 2, publisher: { getTransceivers: () => [] } }
  })
  Object.assign((me as unknown as { engine: object }).engine, {
    removeTrack: () => true,
    negotiate: () => (answers ? Promise.resolve() : new Promise(() => {}))
  })
  return {
    media,
    room,
    publication,
    stream: { getTracks: () => [captured] } as unknown as MediaStream,
    states: () => [captured, ...captured.copies].map((t) => t.readyState)
  }
}

const drop = (room: Room): void => {
  const inner = room as unknown as { state: string; handleDisconnect: (stop?: boolean) => void }
  inner.state = 'connected'
  inner.handleDisconnect(room.options.stopLocalTrackOnUnpublish)
}

// Regressão: alguém na sala não decodificava o codec da live, o SDK abria a reserva sobre uma
// cópia da captura, e ela seguia capturando a tela depois que a live parava.
describe('a cópia da captura que a reserva usa', () => {
  it('parar a live solta a captura e a cópia, mesmo com a sala sem responder', () => {
    const { media, stream, states } = onAir(false)
    releaseMediaStream(media, stream)
    expect(states()).toEqual(['ended', 'ended'])
  })

  it('a sala caiu: a captura fica para a próxima conexão, a cópia não', () => {
    const { room, states } = onAir()
    drop(room)
    expect(states()).toEqual(['live', 'ended'])
  })

  it('o servidor tirou a live da sala: a cópia para', async () => {
    const { room, publication, states } = onAir()
    await room.localParticipant.unpublishTrack(publication.track!)
    expect(states()).toEqual(['live', 'ended'])
  })
})
