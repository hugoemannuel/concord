import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { receivesHevc, setHevcDropped } from './hevcReceive'
import { takeHevcDecodeFailure } from './screenHevcFailure'
import { LAYER_SETTLE_MS } from './liveLayer'
import { useLiveVideoSizeStore } from '../store/liveVideoSizeStore'
import { VideoQuality } from 'livekit-client'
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
  room: { state: string; publishing: boolean; simulateScenario: Mock }
  /** Mais alguém transmitindo; `decoder`: o desta live. */
  addLive: (identity: string, decoder: FakeDecoder) => FakePublication
}

function setup({ publishing = false } = {}): Setup {
  const decoder: FakeDecoder = { dead: false }
  const screen = screenPublication(decoder)
  const audio = audioPublication()
  const bia = { identity: 'bia:screen', trackPublications: new Map([['v', screen], ['a', audio]]) }
  const remoteParticipants = new Map([['bia:screen', bia]])
  const room = {
    state: 'connected',
    /** A minha própria live pelo Chromium. */
    publishing,
    remoteParticipants,
    localParticipant: { getTrackPublication: () => (room.publishing ? {} : undefined) },
    simulateScenario: vi.fn(async () => {})
  }
  const reception = new ScreenReception(room as unknown as ReceptionRoom, vi.fn())
  reception.setWatched(['bia'])
  screen.setSubscribed.mockClear()
  audio.setSubscribed.mockClear()
  const addLive = (identity: string, other: FakeDecoder): FakePublication => {
    const video = screenPublication(other)
    remoteParticipants.set(identity, { identity, trackPublications: new Map([['v', video]]) })
    return video
  }
  return { reception, decoder, screen, audio, room, addLive }
}

/** Quantas vezes o app soltou a faixa para assinar de novo. */
const renewals = (pub: FakePublication): number =>
  pub.setSubscribed.mock.calls.filter(([on]) => !on).length

const ticks = (n: number): Promise<unknown> => vi.advanceTimersByTimeAsync(TICK * n)
/** O servidor tirou a faixa: o SDK avisa (RoomEvent.TrackUnsubscribed). */
async function serverRemoves(reception: ScreenReception): Promise<void> {
  reception.unsubscribed('bia:screen')
  await vi.advanceTimersByTimeAsync(0)
}
/** Leituras com o servidor sempre confirmando a saída da faixa. */
async function ticksRenewing(reception: ScreenReception, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await ticks(1)
    await serverRemoves(reception)
  }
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
    decoder.dead = true
    await ticks(2)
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

  it('regressão: transmitindo pelo Chromium a reserva espera a minha live acabar, e então vem', async () => {
    const { reception, decoder, screen, room } = setup({ publishing: true })
    decoder.dead = true
    await ticksRenewing(reception, 40)
    // A minha live fica no ar; assinar de novo já não tinha adiantado, então não insiste.
    expect(room.simulateScenario).not.toHaveBeenCalled()
    expect(receivesHevc()).toBe(true)
    expect(renewals(screen)).toBe(1)
    expect(screen.isDesired).toBe(true)

    room.publishing = false
    await ticks(1)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)
    expect(receivesHevc()).toBe(false)
    reception.stop()
  })

  it('a espera pela minha live vai para a telemetria uma vez só', async () => {
    const { reception, decoder, room } = setup({ publishing: true })
    Object.assign(decoder, { dead: true, none: true })
    await ticks(2)
    expect(takeHevcDecodeFailure('bia')).toMatch(/; sem decodificador; espera a própria live$/)
    await ticks(30)
    expect(takeHevcDecodeFailure('bia')).toBeNull()
    room.publishing = false
    await ticks(1)
    expect(takeHevcDecodeFailure('bia')).toMatch(/; passou para a reserva$/)
    reception.stop()
  })

  it('regressão: caiu durante uma retomada longa da sala: não gasta tentativa, e age quando ela volta', async () => {
    const { reception, decoder, screen, room } = setup()
    await ticks(3)
    room.state = 'signalReconnecting'
    Object.assign(decoder, { dead: true, none: true })
    await ticksRenewing(reception, 40)
    expect(screen.setSubscribed).not.toHaveBeenCalled()
    expect(room.simulateScenario).not.toHaveBeenCalled()
    expect(receivesHevc()).toBe(true)
    expect(takeHevcDecodeFailure('bia')).toBeNull()

    room.state = 'connected'
    await ticks(1)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)
    reception.stop()
  })

  it('regressão: clicar em assistir de novo devolve as tentativas; o app reaplicar a mesma lista, não', async () => {
    const { reception, decoder, screen, room } = setup()
    setHevcDropped(true)
    decoder.dead = true
    await ticksRenewing(reception, 40)
    expect(renewals(screen)).toBe(3)

    reception.setWatched(['bia'])
    await ticksRenewing(reception, 40)
    expect(renewals(screen)).toBe(3)

    reception.setWatched([])
    reception.setWatched(['bia'])
    screen.setSubscribed.mockClear()
    await ticksRenewing(reception, 40)
    expect(renewals(screen)).toBe(3)
    expect(room.simulateScenario).not.toHaveBeenCalled()
    reception.stop()
  })

  it('quem parou de transmitir e voltou: assistir de novo também é um clique novo', async () => {
    const { reception, decoder, screen } = setup()
    setHevcDropped(true)
    decoder.dead = true
    await ticksRenewing(reception, 40)
    reception.prune([], {})
    reception.setWatched(['bia'])
    screen.setSubscribed.mockClear()
    await ticksRenewing(reception, 40)
    expect(renewals(screen)).toBe(3)
    reception.stop()
  })

  it('regressão: com a conexão nova já pedida, as outras lives paradas não são reassinadas', async () => {
    const { reception, decoder, room, addLive } = setup()
    const caio = addLive('caio:screen', { dead: false })
    reception.setWatched(['bia', 'caio'])
    caio.setSubscribed.mockClear()
    await ticks(3)
    Object.assign(decoder, { dead: true, none: true })
    await ticks(1)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)

    const late = addLive('dora:screen', { dead: true })
    reception.setWatched(['bia', 'caio', 'dora'])
    late.setSubscribed.mockClear()
    await ticks(5)
    expect(renewals(late)).toBe(0)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)

    // Voltou, ainda em H.265 e parada: aí sim.
    reception.reconnected()
    await ticks(1)
    expect(renewals(late)).toBe(1)
    reception.stop()
  })

  it('a conexão nova não pôde ser pedida: as lives voltam a ser cuidadas', async () => {
    const { reception, decoder, screen, room } = setup()
    room.simulateScenario.mockRejectedValueOnce(new Error('sem sinal'))
    Object.assign(decoder, { dead: true, none: true })
    await ticks(2)
    expect(renewals(screen)).toBe(0)
    await ticks(2)
    expect(renewals(screen)).toBe(1)
    reception.stop()
  })

  it('regressão: a placa que já abriu H.265 nesta chamada não é marcada (o driver pode estar reiniciando)', async () => {
    const { reception, decoder, room, addLive } = setup()
    await ticks(3)
    decoder.dead = true
    await ticks(1)
    await serverRemoves(reception)
    await ticks(2)
    expect(room.simulateScenario).toHaveBeenCalledTimes(1)
    expect(hevcDecodeFailed).not.toHaveBeenCalled()

    // Nem por causa de outra live, aberta já no meio do reinício.
    setHevcDropped(false)
    reception.reconnected()
    addLive('caio:screen', { dead: true })
    reception.setWatched(['bia', 'caio'])
    await ticks(2)
    reception.unsubscribed('caio:screen')
    await ticks(3)
    expect(room.simulateScenario).toHaveBeenCalledTimes(2)
    expect(hevcDecodeFailed).not.toHaveBeenCalled()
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

describe('ScreenReception — tamanho da live na tela', () => {
  it('encolher a live pede a camada de baixo depois de soltar; sair da chamada para de vigiar', async () => {
    const { reception, screen } = setup()
    const setVideoQuality = vi.fn()
    Object.assign(screen, { setVideoQuality })
    const { report, remove } = useLiveVideoSizeStore.getState()
    report('v', 'bia', 200)
    expect(setVideoQuality).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(LAYER_SETTLE_MS)
    expect(setVideoQuality).toHaveBeenLastCalledWith(VideoQuality.LOW)
    reception.stop()
    report('v', 'bia', 900)
    await vi.advanceTimersByTimeAsync(LAYER_SETTLE_MS)
    expect(setVideoQuality).toHaveBeenCalledTimes(1)
    remove('v')
  })
})
