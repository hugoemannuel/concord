import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { setAnnouncedLives } from './announcedLives'
import { ScreenReception, SWITCH_HOLD_MS, type ReceptionRoom } from './screenReception'

// Quem assiste enquanto a pessoa troca a janela da live (ADR 0150): no Windows a live sai da
// sala por um instante, e sem segurar o lugar dela eu era tirado da live.

const stream = (name: string): MediaStream => ({ name }) as unknown as MediaStream
const OLD = { bia: stream('antiga') }

interface Viewer {
  reception: ScreenReception
  refresh: Mock
  /** O que a sala mostra agora, na ordem em que o livekit.ts entrega. */
  room: (streams: Record<string, MediaStream>, available: string[]) => ReturnType<ScreenReception['keepScreens']>
  /** A publicação da live nova chegou: foi assinada? */
  subscribes: () => boolean
}

/** Assisto à live da Bia, que está ao vivo. */
function watching(): Viewer {
  const remoteParticipants = new Map<string, object>()
  const refresh = vi.fn()
  const reception = new ScreenReception(
    {
      state: 'connected',
      remoteParticipants,
      localParticipant: { getTrackPublication: () => undefined },
      simulateScenario: vi.fn(async () => {})
    } as unknown as ReceptionRoom,
    refresh
  )
  setAnnouncedLives(['bia'])
  reception.setWatched(['bia'])
  const room: Viewer['room'] = (streams, available) => {
    reception.prune(available, streams)
    return reception.keepScreens(streams, available)
  }
  room(OLD, ['bia'])
  const subscribes = (): boolean => {
    const setSubscribed = vi.fn()
    const video = {
      source: 'screen_share',
      kind: 'video',
      isDesired: false,
      setSubscribed,
      setEnabled: vi.fn()
    }
    remoteParticipants.set('bia:screen', {
      identity: 'bia:screen',
      trackPublications: new Map([['v', video]])
    })
    reception.apply()
    return setSubscribed.mock.calls.some(([on]) => on === true)
  }
  return { reception, refresh, room, subscribes }
}

const KEPT = { screenStreams: OLD, availableScreens: ['bia'] }
const GONE = { screenStreams: {}, availableScreens: [] }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() })
})
afterEach(() => {
  setAnnouncedLives([])
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ScreenReception: a pessoa trocou a janela da live', () => {
  it('regressão: a live some da sala por um instante e eu continuo nela, com a janela nova', () => {
    const { reception, room, subscribes } = watching()
    expect(room({}, [])).toEqual(KEPT)
    // Os outros avisos da saída (som, participante) não a soltam.
    expect(room({}, [])).toEqual(KEPT)
    expect(subscribes()).toBe(true)
    expect(room({}, ['bia'])).toEqual(KEPT)
    const next = { bia: stream('nova') }
    expect(room(next, ['bia'])).toEqual({ screenStreams: next, availableScreens: ['bia'] })
    reception.stop()
  })

  it('a faixa acaba antes de a publicação sair: segura do mesmo jeito', () => {
    const { reception, room, subscribes } = watching()
    expect(room({}, ['bia'])).toEqual(KEPT)
    expect(room({}, [])).toEqual(KEPT)
    expect(subscribes()).toBe(true)
    reception.stop()
  })

  it('a pessoa parou mesmo: some na hora, e se ela voltar começa sem mim', () => {
    const { reception, refresh, room, subscribes } = watching()
    room({}, [])
    setAnnouncedLives([])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(room({}, [])).toEqual(GONE)
    expect(subscribes()).toBe(false)
    reception.stop()
  })

  it('o fim foi anunciado antes de a live sair da sala: não segura nada', () => {
    const { reception, refresh, room } = watching()
    setAnnouncedLives([])
    expect(refresh).not.toHaveBeenCalled()
    expect(room({}, [])).toEqual(GONE)
    reception.stop()
  })

  it('a nova não veio no prazo: larga, e não segura de novo', () => {
    const { reception, refresh, room } = watching()
    room({}, [])
    vi.advanceTimersByTime(SWITCH_HOLD_MS - 1)
    // Um aviso no meio não estica o prazo.
    expect(room({}, [])).toEqual(KEPT)
    vi.advanceTimersByTime(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(room({}, [])).toEqual(GONE)
    expect(room({}, [])).toEqual(GONE)
    reception.stop()
  })

  it('parei de assistir no meio, ou nem assistia: nada fica na tela', () => {
    const { reception, room } = watching()
    room({}, [])
    reception.setWatched([])
    expect(room({}, [])).toEqual(GONE)
    room({ caio: stream('caio') }, ['caio'])
    setAnnouncedLives(['bia', 'caio'])
    expect(room({}, [])).toEqual(GONE)
    reception.stop()
  })

  it('saí da chamada: não ouve mais os anúncios', () => {
    const { reception, refresh, room } = watching()
    room({}, [])
    reception.stop()
    setAnnouncedLives([])
    expect(refresh).not.toHaveBeenCalled()
  })
})
