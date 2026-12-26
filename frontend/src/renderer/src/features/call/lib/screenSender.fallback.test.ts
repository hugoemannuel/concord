import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADAPT } from './screenAdaptController'
import { clearScreenCodecCache } from './screenCodecSupport'
import { sendingCodec, setup } from './screenSender.fakes'

// O navegador troca o codec da live sozinho e ela é republicada num codec seguro.

beforeEach(() => {
  vi.useFakeTimers()
  clearScreenCodecCache()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('troca de codec no ar', () => {
  it('regressão: H.265 trocou sozinho para VP8 → republica em H.264, marca o H.265 e avisa', async () => {
    const { screen, participant, stream, track, data, fallbacks } = setup({
      h265: true,
      h264: true
    })
    await screen.publish(stream)
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.unpublishTrack).toHaveBeenCalledWith(track, false)
    expect(participant.publishTrack).toHaveBeenCalledTimes(2)
    expect(participant.publishTrack).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ videoCodec: 'h264', backupCodec: { codec: 'vp8' } })
    )
    expect(JSON.parse(data.get('salinha:screen-h265-software') ?? '{}').at).toBeGreaterThan(0)
    expect(fallbacks.at(-1)).toEqual({ from: 'h265', to: 'h264' })
    // Republicada em H.264 e saindo nele: não republica de novo.
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/H264'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 3)
    expect(participant.publishTrack).toHaveBeenCalledTimes(2)
    screen.stop()
    expect(fallbacks.at(-1)).toBeNull()
  })

  it('H.264 também troca sozinho: última parada é o VP8, que não troca mais', async () => {
    const { screen, participant, stream, track, fallbacks } = setup({ h265: true, h264: true })
    await screen.publish(stream)
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.publishTrack).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ videoCodec: 'vp8', backupCodec: false })
    )
    expect(fallbacks.at(-1)).toEqual({ from: 'h265', to: 'vp8' })
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 4)
    expect(participant.publishTrack).toHaveBeenCalledTimes(3)
    screen.stop()
  })

  it('regressão: parar a live durante a troca tira da sala a tela que chega depois', async () => {
    const { screen, participant, stream, track, video, fallbacks, views } = setup({
      h265: true,
      h264: true
    })
    await screen.publish(stream)
    const publication = await participant.publishTrack()
    participant.publishTrack.mockClear()
    const sent = Promise.withResolvers<typeof publication>()
    participant.publishTrack.mockReturnValueOnce(sent.promise)
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.publishTrack).toHaveBeenCalledTimes(1) // republicando em H.264

    screen.stop(stream)
    participant.unpublishTrack.mockClear()
    sent.resolve(publication)
    await vi.advanceTimersByTimeAsync(0)
    // Sem parar a captura: se foi a sala que caiu, a próxima conexão a publica de novo.
    expect(participant.unpublishTrack.mock.calls).toEqual([[video, false]])

    // O controlador não volta, nem o aviso da troca.
    const reads = track.getRTCStatsReport.mock.calls.length
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 3)
    expect(track.getRTCStatsReport.mock.calls.length).toBe(reads)
    expect([views.at(-1), fallbacks.at(-1)]).toEqual([null, null])
  })
})
