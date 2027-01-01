import { requireOptionalNativeModule } from 'expo'
import { MediaStreamTrack } from '@livekit/react-native-webrtc'
import { AudioPresets, Room, RoomEvent, Track, type TrackPublishOptions } from 'livekit-client'
import { releaseNativeTrack } from './releaseNativeTrack'
import { sealTransports } from './sealTransports'
import type { ScreenAudioInput, ScreenAudioLink } from './screenAudioShare'
import { routeScreenPeers, SCREEN_RTC_CONFIG } from './screenPeerRouting'

// A segunda conexão da minha transmissão, que leva o som do aparelho (docs/adr/0122). Fala com o SDK e com o módulo
// nativo (mobile/modules/screen-audio), como o livekitMedia.ts (ADR 0023); o teste usa os dois falsos.

interface ScreenAudioNative {
  /** Começa a capturar o som do aparelho; devolve o id da faixa, ou null se ele não deixar. */
  start: (videoTrackId: string) => Promise<string | null>
  stop: () => void
  useScreenFactory: (on: boolean) => void
}

/** Música e filme em estéreo, como no desktop: sem os cortes de silêncio e a redundância pensados para voz. */
const soundOptions = (): TrackPublishOptions => ({
  name: 'screen-audio',
  source: Track.Source.ScreenShareAudio,
  audioPreset: AudioPresets.musicHighQualityStereo,
  forceStereo: true,
  dtx: false,
  red: false
})

const localTrack = (id: string): MediaStreamTrack =>
  new MediaStreamTrack({ id, kind: 'audio', remote: false, enabled: true, readyState: 'live', constraints: {}, settings: {}, peerConnectionId: -1 } as never)

/** Captura o som do aparelho e o publica como `<userId>:screen`; null se este aparelho não deixa capturar. */
export async function openScreenAudio({ url, token, videoTrackId }: ScreenAudioInput): Promise<ScreenAudioLink | null> {
  const native = requireOptionalNativeModule<ScreenAudioNative>('ScreenAudio')
  const trackId = (await native?.start(videoTrackId)) ?? null
  if (!native || !trackId) return null
  routeScreenPeers((on) => native.useScreenFactory(on))
  const room = new Room()
  sealTransports(room as never)
  const track = localTrack(trackId)
  let closing: Promise<void> | null = null
  const close = (): Promise<void> =>
    (closing ??= (async () => {
      native.stop()
      await room.disconnect().catch(() => {})
      releaseNativeTrack(track)
    })())
  // Tirado pelo servidor (saí da chamada, perdi a permissão) ou queda de vez: não fica capturando à toa.
  room.on(RoomEvent.Disconnected, () => void close())
  try {
    await room.connect(url, token, { autoSubscribe: false, rtcConfig: SCREEN_RTC_CONFIG })
    await room.localParticipant.publishTrack(track as never, soundOptions())
    return { close }
  } catch (err) {
    await close()
    throw err
  }
}
