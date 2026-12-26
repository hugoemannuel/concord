import type { LocalParticipant, LocalTrackPublication } from 'livekit-client'
import { describe, expect, it, vi } from 'vitest'
import { StreamUnpublisher } from './streamUnpublisher'

type FakeTrack = { id: string }

/** O que está publicado, por faixa; como no SDK, tirar o que não está publicado não faz nada. */
function fakeRoom(): {
  unpublisher: StreamUnpublisher
  inRoom: Set<FakeTrack>
  unpublishTrack: ReturnType<typeof vi.fn>
} {
  const inRoom = new Set<FakeTrack>()
  const unpublishTrack = vi.fn(async (track: FakeTrack) => void inRoom.delete(track))
  const participant = { unpublishTrack } as unknown as LocalParticipant
  return { unpublisher: new StreamUnpublisher(participant), inRoom, unpublishTrack }
}

const streamOf = (...tracks: FakeTrack[]): MediaStream =>
  ({ getTracks: () => tracks }) as unknown as MediaStream
const publicationOf = (mediaStreamTrack: FakeTrack): LocalTrackPublication =>
  ({ track: { mediaStreamTrack } }) as unknown as LocalTrackPublication

describe('StreamUnpublisher', () => {
  it('tira da sala e para cada faixa do stream', async () => {
    const { unpublisher, inRoom, unpublishTrack } = fakeRoom()
    const [video, audio] = [{ id: 'v' }, { id: 'a' }]
    inRoom.add(video).add(audio)
    await unpublisher.unpublish(streamOf(video, audio))
    expect(inRoom.size).toBe(0)
    expect(unpublishTrack.mock.calls).toEqual([
      [video, true],
      [audio, true]
    ])
  })

  it('regressão: câmera desligada enquanto a conexão era refeita não volta para a sala', async () => {
    const { unpublisher, inRoom } = fakeRoom()
    const camera = { id: 'v' }
    // O SDK a tirou da sala por um instante: desligar agora não a encontra.
    await unpublisher.unpublish(streamOf(camera))
    // E publica de novo a mesma faixa, já parada.
    inRoom.add(camera)
    await unpublisher.published(publicationOf(camera))
    expect(inRoom.size).toBe(0)
  })

  it('o que continua ligado volta e fica', async () => {
    const { unpublisher, inRoom, unpublishTrack } = fakeRoom()
    const camera = { id: 'v' }
    inRoom.add(camera)
    await unpublisher.published(publicationOf(camera))
    await unpublisher.published({ track: undefined } as unknown as LocalTrackPublication)
    expect(inRoom.has(camera)).toBe(true)
    expect(unpublishTrack).not.toHaveBeenCalled()
  })
})
