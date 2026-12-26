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
    const { screen, participant, stream, track, video, data, fallbacks } = setup({
      h265: true,
      h264: true
    })
    await screen.publish(stream)
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.unpublishTrack).toHaveBeenCalledWith(track, false)
    expect(participant.publishTrack).toHaveBeenCalledTimes(2)
    // A nova entra antes de a antiga sair (quem assiste não perde a live nem clica de novo), com
    // uma cópia: a mesma faixa ficaria na fila do servidor até a antiga sair. Depois volta à original.
    const [copy] = video.copies
    expect(participant.publishTrack.mock.calls[1][0]).toBe(copy)
    const order = [participant.publishTrack.mock.invocationCallOrder[1]]
      .concat(participant.unpublishTrack.mock.invocationCallOrder[0])
      .concat(track.replaceTrack.mock.invocationCallOrder[0])
      .concat(copy.stop.mock.invocationCallOrder[0])
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(track.replaceTrack).toHaveBeenCalledWith(video, true)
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

  it('a sala recusou a nova publicação: a antiga fica no ar e a cópia da captura não sobra ligada', async () => {
    const { screen, participant, stream, track, video } = setup({ h265: true, h264: true })
    await screen.publish(stream)
    participant.publishTrack.mockRejectedValueOnce(new Error('recusada'))
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.unpublishTrack).not.toHaveBeenCalled()
    expect(video.copies[0].stop).toHaveBeenCalledTimes(1)
    screen.stop()
  })

  it('a cópia que entra na sala leva a dica de conteúdo (jogo a 60 não vira texto)', async () => {
    const { screen, stream, track, video } = setup({ h265: true, h264: true })
    video.contentHint = 'motion'
    await screen.publish(stream)
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(video.copies[0].contentHint).toBe('motion')
    screen.stop()
  })

  it('regressão: a saída da antiga foi recusada: a nova segue com a captura, e parar a encontra', async () => {
    const { screen, participant, stream, track, video, fallbacks } = setup({ h265: true, h264: true })
    await screen.publish(stream)
    participant.unpublishTrack.mockRejectedValueOnce(new Error('negociação falhou'))
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(track.replaceTrack).toHaveBeenCalledWith(video, true)
    const [copy] = video.copies
    expect(copy.stop).toHaveBeenCalledTimes(1)
    expect(track.replaceTrack.mock.invocationCallOrder[0]).toBeLessThan(
      copy.stop.mock.invocationCallOrder[0]
    )
    expect(fallbacks.at(-1)).toEqual({ from: 'h265', to: 'h264' })
    screen.stop()
  })

  it('regressão: a nova não aceitou a captura: segue com a cópia viva, que para junto com a live', async () => {
    const { screen, participant, stream, track, video } = setup({ h265: true, h264: true })
    await screen.publish(stream)
    track.replaceTrack.mockRejectedValueOnce(new Error('recusada'))
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.publishTrack).toHaveBeenCalledTimes(2)
    const [copy] = video.copies
    expect(copy.stop).not.toHaveBeenCalled()
    // Parar a live tira da sala e para cada faixa do stream (StreamUnpublisher).
    expect(stream.getVideoTracks()).toEqual([video, copy])
    screen.stop()
  })

  it('parou durante a troca e a nova ficou com a cópia: ela sai da sala e para', async () => {
    const { screen, participant, stream, track, video } = setup({ h265: true, h264: true })
    await screen.publish(stream)
    track.replaceTrack.mockImplementationOnce(async () => {
      Object.assign(track, { mediaStreamTrack: video.copies[0] })
      screen.stop(stream)
      throw new Error('recusada')
    })
    track.getRTCStatsReport.mockResolvedValue(sendingCodec('video/VP8'))
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 2)
    expect(participant.unpublishTrack).toHaveBeenLastCalledWith(track, true)
  })

  it('regressão: parar a live durante a troca tira da sala a tela que chega depois', async () => {
    const { screen, participant, stream, track, fallbacks, views } = setup({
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
    expect(participant.unpublishTrack.mock.calls).toEqual([
      [track, false],
      [track, false]
    ])

    // O controlador não volta, nem o aviso da troca.
    const reads = track.getRTCStatsReport.mock.calls.length
    await vi.advanceTimersByTimeAsync(ADAPT.tickMs * 3)
    expect(track.getRTCStatsReport.mock.calls.length).toBe(reads)
    expect([views.at(-1), fallbacks.at(-1)]).toEqual([null, null])
  })
})
