import { Track, type LocalParticipant, type LocalTrack, type LocalTrackPublication } from 'livekit-client'

// Microfone da chamada na sala do LiveKit: publica, muta e troca o
// dispositivo. A track é do store (ele a cria e para); a sala recebe uma cópia,
// que é daqui: a sala não para as tracks (CallMedia). Numa conexão refeita o SDK
// tira o microfone da sala e o publica de novo sozinho (a mesma LocalTrack): por
// 1 a 2 s não há publicação, e o mudo pedido nesse intervalo tem de valer (ADR 0139).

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
  /** O que a sala publicou, e de qual microfone. Vale também enquanto o SDK a publica de novo. */
  private sent: { track: LocalTrack; from: MediaStreamTrack } | null = null
  /** O mudo pedido por último. */
  private muted = false

  constructor(private readonly participant: () => LocalParticipant) {}

  /** Guarda o microfone (publicado agora ou quando ensure() puder). */
  setTrack(track: MediaStreamTrack): void {
    this.track = track
  }

  /** Solta o que está aberto na sala: saí dela ou perdi a permissão de falar. */
  stop(): void {
    this.sent = null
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
    const from = this.track
    if (!from) return
    this.stop()
    this.muted = muted
    const publication = await this.participant().publishTrack(this.copy(from), {
      source: Track.Source.Microphone,
      name: 'microphone',
      stream: MIC_STREAM,
      audioPreset: MIC_AUDIO_PRESET
    })
    if (publication.track) this.sent = { track: publication.track, from }
    // O mudo pode ter mudado enquanto publicava.
    if (this.muted) await publication.mute()
  }

  /** Publica o microfone se ainda não está publicado. */
  async ensure(muted: boolean): Promise<void> {
    if (!this.track) return
    if (this.participant().getTrackPublication(Track.Source.Microphone)) return
    await this.publish(muted)
  }

  async setMuted(muted: boolean): Promise<void> {
    this.muted = muted
    // Direto na faixa: ainda sendo publicada, ou fora da sala por um instante, o som já para.
    for (const copy of this.copies) copy.enabled = !muted
    if (muted) await this.sent?.track.mute()
    else await this.sent?.track.unmute()
  }

  /**
   * A sala publicou o microfone (RoomEvent.LocalTrackPublished). Se foi o SDK, numa conexão
   * refeita, confere o que mudou enquanto ele estava fora. Ele volta mudo se eu fiquei mudo,
   * porque o SDK lê o mudo da própria faixa.
   */
  async republished(publication: LocalTrackPublication): Promise<void> {
    if (!this.sent || publication.track !== this.sent.track) return
    if (this.track && this.track !== this.sent.from) await this.replace(this.track)
    // Voltei a falar depois do pedido de publicação: o SDK avisou com o id antigo, e o servidor
    // seguiria descartando a minha voz. Ele só avisa de novo se o mudo mudar.
    if (this.muted || !publication.trackInfo?.muted) return
    await this.sent.track.mute()
    await this.setMuted(this.muted)
  }

  /** Troca o microfone publicado (outro dispositivo) sem sair da sala. */
  async replace(track: MediaStreamTrack): Promise<void> {
    this.track = track
    const publication = this.participant().getTrackPublication(Track.Source.Microphone)
    // Fora da sala por um instante: troca quando voltar (republished).
    if (!publication?.track) return
    const copy = this.copy(track)
    try {
      // userProvidedTrack: o SDK não para nem recria a track; a cópia antiga é nossa.
      await publication.track.replaceTrack(copy, true)
      if (this.sent) this.sent.from = track
    } catch (error) {
      copy.stop()
      throw error
    }
    // Com um stop() no meio da troca, esta já foi solta e não está na lista.
    this.release(Math.max(0, this.copies.indexOf(copy)))
  }
}
