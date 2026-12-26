import type { LocalParticipant, LocalTrackPublication } from 'livekit-client'

// Tira a câmera e a tela da sala. Numa conexão refeita o SDK despublica tudo e publica de
// novo sozinho: desligar nesse intervalo não acha a publicação, e sobraria na sala uma faixa
// já parada, que o app tomaria pela câmera na próxima vez. Ver docs/adr/0139.

export class StreamUnpublisher {
  /** O que o app já desligou (a faixa para junto e nunca é publicada outra vez por ele). */
  private readonly off = new WeakSet<MediaStreamTrack>()

  constructor(private readonly participant: LocalParticipant) {}

  /** Despublica e para as tracks do stream, já: com a sala travada a negociação leva segundos. */
  async unpublish(stream: MediaStream): Promise<void> {
    await Promise.all(
      stream.getTracks().map((track) => {
        this.off.add(track)
        return this.participant.unpublishTrack(track, true)
      })
    )
  }

  /** Uma faixa minha entrou na sala (RoomEvent.LocalTrackPublished). */
  async published({ track }: LocalTrackPublication): Promise<void> {
    const sent = track?.mediaStreamTrack
    if (sent && this.off.has(sent)) await this.participant.unpublishTrack(sent, true)
  }
}
