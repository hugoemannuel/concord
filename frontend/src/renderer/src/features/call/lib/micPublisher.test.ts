import { describe, expect, it, vi } from 'vitest'

vi.mock('livekit-client', () => ({ Track: { Source: { Microphone: 'microphone' } } }))

import type { LocalParticipant, LocalTrackPublication } from 'livekit-client'
import { MicPublisher } from './micPublisher'

// Track falsa com o ciclo de vida que importa: stop() a encerra para sempre.
class FakeTrack {
  readyState: 'live' | 'ended' = 'live'
  enabled = true
  stop(): void {
    this.readyState = 'ended'
  }
  clone(): FakeTrack {
    const copy = new FakeTrack()
    copy.enabled = this.enabled
    return copy
  }
}

/** A LocalAudioTrack do SDK: o mudo é dela, fecha a faixa, e só avisa o servidor quando muda. */
class FakeLocalTrack {
  isMuted = false
  constructor(
    public mediaStreamTrack: FakeTrack,
    private readonly tellServer: (muted: boolean) => void
  ) {}
  mute = vi.fn(async () => this.change(true))
  unmute = vi.fn(async () => this.change(false))
  replaceTrack = vi.fn(async (next: FakeTrack) => {
    this.mediaStreamTrack = next
    next.enabled = !this.isMuted
  })
  private change(muted: boolean): void {
    if (this.isMuted === muted) return
    this.isMuted = muted
    this.mediaStreamTrack.enabled = !muted
    this.tellServer(muted)
  }
}

interface FakePublication {
  track: FakeLocalTrack
  /** O que o servidor soube no pedido de publicação. */
  trackInfo: { muted: boolean }
  mute: () => Promise<void>
  unmute: () => Promise<void>
}

/** Participante local com o que o SDK faz ao publicar, ao refazer a conexão e ao o servidor despublicar. */
function fakeParticipant(): {
  participant: LocalParticipant
  published: () => FakeTrack | undefined
  publication: () => LocalTrackPublication
  serverUnpublish: () => void
  serverMuted: () => boolean
  republish: (during?: () => Promise<void>, afterRequest?: () => Promise<void>) => Promise<void>
} {
  let publication: FakePublication | undefined
  let serverMuted = false
  const publish = (track: FakeLocalTrack): FakePublication => {
    serverMuted = track.isMuted
    publication = {
      track,
      trackInfo: { muted: track.isMuted },
      mute: () => track.mute(),
      unmute: () => track.unmute()
    }
    return publication
  }
  const participant = {
    publishTrack: vi.fn(async (track: FakeTrack) => {
      await Promise.resolve()
      // Fora da sala o aviso vai com o id antigo e se perde.
      return publish(new FakeLocalTrack(track, (muted) => publication && (serverMuted = muted)))
    }),
    getTrackPublication: vi.fn(() => publication)
  }
  return {
    participant: participant as unknown as LocalParticipant,
    published: () => publication?.track.mediaStreamTrack,
    publication: () => publication as unknown as LocalTrackPublication,
    // Sem permissão de falar o LiveKit despublica o microfone; a cópia segue aberta
    // (stopLocalTrackOnUnpublish: false).
    serverUnpublish: () => {
      publication = undefined
    },
    serverMuted: () => serverMuted,
    // republishAllTracks: a mesma LocalTrack sai e volta; o mudo vai no pedido (`muted`).
    republish: async (during, afterRequest) => {
      const { track } = publication!
      publication = undefined
      await during?.()
      const asked = track.isMuted
      await afterRequest?.()
      publish(track).trackInfo.muted = serverMuted = asked
    }
  }
}

const asTrack = (t: FakeTrack): MediaStreamTrack => t as unknown as MediaStreamTrack

describe('MicPublisher', () => {
  it('ao voltar a permissão, republica som vivo e não deixa a cópia antiga aberta (#369)', async () => {
    const lk = fakeParticipant()
    const mic = new FakeTrack()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(mic))
    await publisher.publish(false)

    const before = lk.published()

    lk.serverUnpublish()
    await publisher.ensure(false)

    expect(mic.readyState).toBe('live')
    expect(before?.readyState).toBe('ended')
    expect(lk.published()?.readyState).toBe('live')
  })

  it('parar solta a cópia publicada, não o microfone do app', async () => {
    const lk = fakeParticipant()
    const mic = new FakeTrack()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.stop()
    publisher.setTrack(asTrack(mic))
    await publisher.publish(false)
    publisher.stop()
    expect(lk.published()?.readyState).toBe('ended')
    expect(mic.readyState).toBe('live')
  })

  it('publica o microfone a 64 kbps, com DTX e RED da sala, também ao republicar', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(false)
    lk.serverUnpublish()
    await publisher.ensure(false)

    const publishTrack = vi.mocked(lk.participant.publishTrack)
    expect(publishTrack).toHaveBeenCalledTimes(2)
    for (const [, options] of publishTrack.mock.calls) {
      expect(options).toMatchObject({ audioPreset: { maxBitrate: 64_000 } })
      expect(options).not.toHaveProperty('dtx', false)
      expect(options).not.toHaveProperty('red', false)
    }
  })

  it('publica a voz num stream só dela: com a sincronia da sala a voz não espera o vídeo da câmera', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(false)

    const [, options] = vi.mocked(lk.participant.publishTrack).mock.calls[0]
    // O padrão do LiveKit junta microfone e câmera no stream "camera".
    expect(options).toMatchObject({ stream: 'voz' })
  })

  it('não publica duas vezes', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(false)
    await publisher.ensure(false)
    expect(lk.participant.publishTrack).toHaveBeenCalledTimes(1)
  })

  it('publica mutado quando pedido', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(true)
    expect(lk.published()?.enabled).toBe(false)
    expect(lk.serverMuted()).toBe(true)
  })

  it('sem microfone guardado não publica', async () => {
    const lk = fakeParticipant()
    await new MicPublisher(() => lk.participant).ensure(false)
    expect(lk.participant.publishTrack).not.toHaveBeenCalled()
  })

  it('trocar o dispositivo publica o novo e solta a cópia antiga sem parar o do app', async () => {
    const lk = fakeParticipant()
    const old = new FakeTrack()
    const next = new FakeTrack()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(old))
    await publisher.publish(false)
    const sentBefore = lk.published()

    await publisher.replace(asTrack(next))

    expect(old.readyState).toBe('live')
    expect(sentBefore?.readyState).toBe('ended')
    expect(lk.published()?.readyState).toBe('live')
    // Republicar depois de uma despublicação usa o microfone novo.
    lk.serverUnpublish()
    await publisher.ensure(false)
    expect(next.readyState).toBe('live')
    expect(lk.published()?.readyState).toBe('live')
  })

  // Regressão: sair da chamada no meio da troca deixava o microfone novo aberto.
  it.each(['sair no meio da troca', 'a troca falhar'])('%s não deixa a cópia nova aberta', async (how) => {
    const lk = fakeParticipant()
    const next = new FakeTrack()
    const copy = new FakeTrack()
    next.clone = () => copy
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(false)
    const publication = lk.participant.getTrackPublication('microphone' as never)
    vi.mocked(publication!.track!.replaceTrack).mockImplementationOnce(async () => {
      if (how === 'a troca falhar') throw new Error('recusada')
      publisher.stop()
      return undefined as never
    })

    await publisher.replace(asTrack(next)).catch(() => {})

    expect(copy.readyState).toBe('ended')
    expect(next.readyState).toBe('live')
  })

  it('muta e desmuta na sala; antes de publicar não quebra', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    await publisher.setMuted(true)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(false)
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([true, false])
    await publisher.setMuted(true)
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([false, true])
    await publisher.setMuted(false)
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([true, false])
  })
})

describe('MicPublisher — a sala refez a conexão', () => {
  async function published(muted: boolean): Promise<{
    lk: ReturnType<typeof fakeParticipant>
    publisher: MicPublisher
    /** Refaz a conexão; `during`: com o microfone fora da sala; `late`: já pedida a publicação. */
    reconnect: (during?: () => Promise<void>, late?: () => Promise<void>) => Promise<void>
  }> {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    publisher.setTrack(asTrack(new FakeTrack()))
    await publisher.publish(muted)
    const reconnect = async (
      during?: () => Promise<void>,
      late?: () => Promise<void>
    ): Promise<void> => {
      await lk.republish(during, late)
      await publisher.republished(lk.publication())
    }
    return { lk, publisher, reconnect }
  }

  it('regressão: ficar mudo com o microfone fora da sala: ele já volta mudo, sem som no meio', async () => {
    const { lk, publisher, reconnect } = await published(false)
    const sent = lk.published()
    await reconnect(async () => {
      await publisher.setMuted(true)
      expect(sent?.enabled).toBe(false)
    })
    expect(lk.publication().trackInfo?.muted).toBe(true)
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([false, true])
  })

  it('regressão: voltar a falar com o microfone fora da sala: ele volta aberto', async () => {
    const { lk, publisher, reconnect } = await published(true)
    await reconnect(() => publisher.setMuted(false))
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([true, false])
  })

  it('regressão: a mudança depois do pedido de publicação também vale', async () => {
    // Na faixa. O que o servidor acha é o SDK que acerta depois, no aviso do participante.
    for (const muted of [true, false]) {
      const { lk, publisher, reconnect } = await published(!muted)
      await reconnect(undefined, () => publisher.setMuted(muted))
      expect(lk.published()?.enabled).toBe(!muted)
    }
  })

  it('sem mudança no meio, volta como estava e nada é mandado a mais', async () => {
    for (const muted of [true, false]) {
      const { lk, reconnect } = await published(muted)
      const track = lk.publication().track as unknown as FakeLocalTrack
      const calls = (): number => track.mute.mock.calls.length + track.unmute.mock.calls.length
      const before = calls()
      await reconnect()
      expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([!muted, muted])
      expect(calls()).toBe(before)
    }
  })

  it('regressão: ficar mudo enquanto o microfone ainda está sendo publicado', async () => {
    const lk = fakeParticipant()
    const publisher = new MicPublisher(() => lk.participant)
    const mic = new FakeTrack()
    const copy = new FakeTrack()
    mic.clone = () => copy
    publisher.setTrack(asTrack(mic))
    const publishing = publisher.ensure(false)
    const muting = publisher.setMuted(true)
    // Já, sem esperar a sala: ela pode estar mandando som antes de responder.
    expect(copy.enabled).toBe(false)
    await Promise.all([muting, publishing])
    expect([lk.published()?.enabled, lk.serverMuted()]).toEqual([false, true])
  })

  it('regressão: trocar de microfone com ele fora da sala: o antigo não continua aberto', async () => {
    const { lk, publisher, reconnect } = await published(false)
    const old = lk.published()
    const next = new FakeTrack()
    const copy = new FakeTrack()
    next.clone = () => copy
    await reconnect(() => publisher.replace(asTrack(next)))
    expect(lk.published()).toBe(copy)
    expect(old?.readyState).toBe('ended')
  })
})
