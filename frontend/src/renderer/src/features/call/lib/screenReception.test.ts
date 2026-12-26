import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { receivesHevc, setHevcDropped } from './hevcReceive'
import { takeHevcDecodeFailure } from './screenHevcFailure'
import { RENEW_TIMEOUT_MS, ScreenReception, type ReceptionRoom } from './screenReception'

const TICK = 2000
const NULL_DECODER = 'NullVideoDecoder (fallback from: ExternalDecoder (D3D11VideoDecoder))'

/** `dead` = nada sai; `none` = nem há decodificador da placa para criar. */
interface FakeDecoder {
  dead: boolean
  none?: boolean
}

interface FakePublication {
  source: string
  kind: string
  isDesired: boolean
  isEnabled: boolean
  setSubscribed: Mock<(on: boolean) => void>
  setEnabled: Mock
  trackInfo?: { layers: object[] }
  track?: { getRTCStatsReport: () => Promise<RTCStatsReport> }
}

/** Uma publicação de tela que baixa quadros em H.265. */
function screenPublication(decoder: FakeDecoder): FakePublication {
  let n = 0
  let decoded = 0
  const pub: FakePublication = {
    source: 'screen_share',
    kind: 'video',
    isDesired: false,
    isEnabled: true,
    trackInfo: { layers: [{}] },
    setSubscribed: vi.fn((v: boolean) => {
      pub.isDesired = v
      // Assinatura nova: contadores do zero.
      if (v) n = decoded = 0
    }),
    setEnabled: vi.fn(),
    track: {
      getRTCStatsReport: async () => {
        n++
        if (!decoder.dead) decoded += 120
        return new Map<string, Record<string, unknown>>([
          ['c', { id: 'c', type: 'codec', mimeType: 'video/H265' }],
          [
            'i',
            {
              id: 'i',
              type: 'inbound-rtp',
              kind: 'video',
              codecId: 'c',
              timestamp: Date.now(),
              framesReceived: n * 120,
              framesDecoded: decoded,
              decoderImplementation: decoder.none
                ? 'NullVideoDecoder'
                : decoder.dead
                  ? NULL_DECODER
                  : 'ExternalDecoder (D3D11VideoDecoder)'
            }
          ]
        ]) as unknown as RTCStatsReport
      }
    }
  }
  return pub
}

function audioPublication(): FakePublication {
  const pub: FakePublication = {
    source: 'screen_share_audio',
    kind: 'audio',
    isDesired: false,
    isEnabled: true,
    setSubscribed: vi.fn((v: boolean) => void (pub.isDesired = v)),
    setEnabled: vi.fn()
  }
  return pub
}

interface Setup {
  reception: ScreenReception
  decoder: FakeDecoder
  screen: FakePublication
  audio: FakePublication
  room: { simulateScenario: Mock }
}

function setup({ publishing = false } = {}): Setup {
  const decoder: FakeDecoder = { dead: false }
  const screen = screenPublication(decoder)
  const audio = audioPublication()
  const bia = { identity: 'bia:screen', trackPublications: new Map([['v', screen], ['a', audio]]) }
  const room = {
    state: 'connected',
    remoteParticipants: new Map([['bia:screen', bia]]),
    localParticipant: { getTrackPublication: () => (publishing ? {} : undefined) },
    simulateScenario: vi.fn(async () => {})
  }
  const reception = new ScreenReception(room as unknown as ReceptionRoom, vi.fn())
  reception.setWatched(['bia'])
  screen.setSubscribed.mockClear()
  audio.setSubscribed.mockClear()
  return { reception, decoder, screen, audio, room }
}

const ticks = (n: number): Promise<unknown> => vi.advanceTimersByTimeAsync(TICK * n)
/** O servidor tirou a faixa: o SDK avisa (RoomEvent.TrackUnsubscribed). */
async function serverRemoves(reception: ScreenReception): Promise<void> {
  reception.unsubscribed('bia:screen')
  await vi.advanceTimersByTimeAsync(0)
}

const hevcDecodeFailed = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  hevcDecodeFailed.mockClear()
  vi.stubGlobal('window', {
    api: { screenShare: { hevcDecodeFailed } },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })
  takeHevcDecodeFailure('bia')
})
afterEach(() => {
  setHevcDropped(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ScreenReception — o decodificador caiu', () => {
  it('regressão: reassina só o vídeo da live, sem a pessoa fazer nada, e não marca o aparelho', async () => {
    const { reception, decoder, screen, audio, room } = setup()
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    expect(screen.setSubscribed.mock.calls).toEqual([[false]])
    decoder.dead = false
    await serverRemoves(reception)
    expect(screen.setSubscribed.mock.calls).toEqual([[false], [true]])
    expect(audio.setSubscribed).not.toHaveBeenCalled()
    expect(hevcDecodeFailed).not.toHaveBeenCalled()
    expect(takeHevcDecodeFailure('bia')).toMatch(/^h265: 60 chegam, .*; reassinou$/)

    // Voltou: não mexe mais.
    await ticks(20)
    expect(screen.setSubscribed).toHaveBeenCalledTimes(2)
    expect(room.simulateScenario).not.toHaveBeenCalled()
    reception.stop()
  })

  it('o servidor não confirmou a saída: reassina no prazo', async () => {
    const { reception, decoder, screen } = setup()
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    decoder.dead = false
    await vi.advanceTimersByTimeAsync(RENEW_TIMEOUT_MS)
    expect(screen.setSubscribed.mock.calls).toEqual([[false], [true]])
    reception.stop()
  })

  it('nem o decodificador novo abre: refaz a conexão sem o H.265 (vem a reserva) e marca o aparelho', async () => {
    const { reception, decoder, room } = setup()
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    await serverRemoves(reception)
    expect(receivesHevc()).toBe(true)
    // A primeira leitura da assinatura nova só guarda os contadores.
    await ticks(2)
    expect(room.simulateScenario).toHaveBeenCalledWith('full-reconnect')
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)
    expect(receivesHevc()).toBe(false)
    expect(hevcDecodeFailed).toHaveBeenCalledTimes(1)
    expect(takeHevcDecodeFailure('bia')).toMatch(/; passou para a reserva$/)
    reception.stop()
  })

  it('regressão: o processo de vídeo do Windows caiu antes: vai direto para a reserva, sem marcar a placa', async () => {
    const { reception, decoder, screen, room } = setup()
    Object.assign(decoder, { dead: true, none: true })
    await ticks(2)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)
    expect(screen.setSubscribed).not.toHaveBeenCalled()
    expect(hevcDecodeFailed).not.toHaveBeenCalled()
    expect(takeHevcDecodeFailure('bia')).toMatch(/; sem decodificador; passou para a reserva$/)
    reception.stop()
  })

  it('transmitindo pelo Chromium: não derruba a minha live; só reassina, até o limite', async () => {
    const { reception, decoder, screen, room } = setup({ publishing: true })
    decoder.dead = true
    for (let i = 0; i < 40; i++) {
      await ticks(1)
      await serverRemoves(reception)
    }
    expect(room.simulateScenario).not.toHaveBeenCalled()
    expect(receivesHevc()).toBe(true)
    expect(screen.setSubscribed.mock.calls.filter(([on]) => !on)).toHaveLength(3)
    expect(screen.isDesired).toBe(true)
    reception.stop()
  })

  it('segura o quadro da live durante a troca (a janela flutuante não fecha)', async () => {
    const { reception, decoder } = setup()
    const before = { bia: {} as MediaStream }
    reception.keepScreens(before, ['bia'])
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    expect(reception.keepScreens({}, ['bia'])).toEqual({
      screenStreams: before,
      availableScreens: ['bia']
    })
    // Parou de assistir no meio: larga na hora.
    reception.setWatched([])
    expect(reception.keepScreens({}, ['bia'])).toEqual({
      screenStreams: {},
      availableScreens: ['bia']
    })
    reception.stop()
  })

  it('a sala esvazia enquanto a conexão é refeita: a live segurada continua na tela, as outras não', async () => {
    const { reception, decoder } = setup()
    const before = { bia: {} as MediaStream }
    reception.keepScreens(before, ['bia', 'caio'])
    Object.assign(decoder, { dead: true, none: true })
    await ticks(2)
    expect(reception.keepScreens({}, [])).toEqual({
      screenStreams: before,
      availableScreens: ['bia']
    })
    reception.stop()
  })
})
