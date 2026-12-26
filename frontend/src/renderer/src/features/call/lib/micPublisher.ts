import { Track, type LocalParticipant } from 'livekit-client'

// Microfone da chamada na sala do LiveKit: publica, muta e troca o
// dispositivo. A track é do store (ele a cria e para); a sala recebe uma cópia,
// que é daqui: a sala não para as tracks (CallMedia).

/** Voz a 64 kbps mono, como o Discord (o padrão do SDK é ~32 kbps). DTX e RED vêm da sala. */
export const MIC_AUDIO_PRESET = { maxBitrate: 64_000 }

/**
 * Stream só da voz. A sala sincroniza faixas do mesmo stream (SyncStreams, no
 * token do backend) para o vídeo da live andar junto com o som dela; o padrão
 * do LiveKit junta microfone e câmera em "camera", e a voz passaria a esperar
 * pelo vídeo da câmera (mais atraso na conversa).
 */
export const MIC_STREAM = 'voz'

export class MicPublisher {
  /** Microfone da chamada, guardado para publicar quando a permissão de falar chegar. */
  private track: MediaStreamTrack | null = null
  /** As cópias abertas, da mais velha para a mais nova (a da sala, ou a que vai entrar nela). */
  private copies: MediaStreamTrack[] = []

  constructor(private readonly participant: () => LocalParticipant) {}

  /** Guarda o microfone (publicado agora ou quando ensure() puder). */
  setTrack(track: MediaStreamTrack): void {
    this.track = track
  }

  /** Solta o que está aberto na sala: saí dela ou perdi a permissão de falar. */
  stop(): void {
    this.release(this.copies.length)
  }

  private copy(track: MediaStreamTrack): MediaStreamTrack {
    const copy = track.clone()
    this.copies.push(copy)
    return copy
  }

  /** Solta as cópias mais velhas. */
  private release(count: number): void {
    this.copies.splice(0, count).forEach((copy) => copy.stop())
  }

  async publish(muted: boolean): Promise<void> {
    if (!this.track) return
    this.stop()
    const publication = await this.participant().publishTrack(this.copy(this.track), {
      source: Track.Source.Microphone,
      name: 'microphone',
      stream: MIC_STREAM,
      audioPreset: MIC_AUDIO_PRESET
    })
    if (muted) await publication.mute()
  }

  /** Publica o microfone se ainda não está publicado. */
  async ensure(muted: boolean): Promise<void> {
    if (!this.track) return
    if (this.participant().getTrackPublication(Track.Source.Microphone)) return
    await this.publish(muted)
  }

  async setMuted(muted: boolean): Promise<void> {
    const publication = this.participant().getTrackPublication(Track.Source.Microphone)
    if (!publication) return
    if (muted) await publication.mute()
    else await publication.unmute()
  }

  /** Troca o microfone publicado (outro dispositivo) sem sair da sala. */
  async replace(track: MediaStreamTrack): Promise<void> {
    this.track = track
    const publication = this.participant().getTrackPublication(Track.Source.Microphone)
    if (!publication?.track) return
    const copy = this.copy(track)
    try {
      // userProvidedTrack: o SDK não para nem recria a track; a cópia antiga é nossa.
      await publication.track.replaceTrack(copy, true)
    } catch (error) {
      copy.stop()
      throw error
    }
    // Com um stop() no meio da troca, esta já foi solta e não está na lista.
    this.release(Math.max(0, this.copies.indexOf(copy)))
  }
}
