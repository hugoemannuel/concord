import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Listener = (event: { type: string; payload: unknown }) => void
const h = vi.hoisted(() => ({
  listener: null as null | Listener,
  play: vi.fn(),
  clip: vi.fn(async () => true)
}))
vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (l: Listener) => {
    h.listener = l
    return () => {
      h.listener = null
    }
  }
}))
vi.mock('./sounds', async (original) => ({
  ...(await original<typeof import('./sounds')>()),
  playSound: h.play
}))
// Os stores e o áudio de verdade dos sons do perfil ficam de fora.
vi.mock('./profileSoundStart', () => ({
  profileSoundDeps: {
    isMuted: () => false,
    volume: () => 0.5,
    apiBase: '/api',
    playClip: h.clip,
    playDefault: () => h.play('liveStart')
  }
}))
vi.mock('../../appsounds/store/appSoundsStore', async () => {
  const { create } = await import('zustand')
  return { useAppSoundsStore: create(() => ({ settings: { pack: 'x', volume: 100, events: {} } })) }
})
// O callStore de verdade puxa LiveKit e áudio: aqui um store zustand com os mesmos campos.
vi.mock('../store/callStore', async () => {
  const { create } = await import('zustand')
  return { useCallStore: create(() => ({})) }
})
vi.mock('../../auth/store/authStore', async () => {
  const { create } = await import('zustand')
  return { useAuthStore: create(() => ({ user: { id: 'eu' } })) }
})

import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useCallStore } from '../store/callStore'
import { startScreenSounds } from './screenSoundsStart'

const WS = { type: 'call:screen', payload: {} }
const LIVE = '/api/live-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const anaOpened = {
  type: 'call:screen',
  payload: { call_id: 'c1', active: true, user: { id: 'ana', live_sound_url: LIVE } }
}

describe('startScreenSounds (store zustand + ouvinte do WS)', () => {
  let stop: () => void

  beforeEach(() => {
    h.play.mockClear()
    h.clip.mockClear()
    useAppSoundsStore.setState({ settings: { pack: 'x', volume: 100, events: {} } })
    useCallStore.setState({
      callId: 'c1',
      status: 'active',
      deafened: false,
      participants: [{ id: 'ana' }] as never,
      screenSharers: [],
      screenWatchers: {}
    })
    stop = startScreenSounds()
  })

  afterEach(() => stop())

  it('live aberta por evento do WS toca; a mesma mudança fora do WS (carga) não', async () => {
    useCallStore.setState({ screenSharers: ['ana'] })
    await Promise.resolve() // o turno acabou sem evento do WS: era carga
    h.listener?.(WS)
    expect(h.play).not.toHaveBeenCalled()

    useCallStore.setState({ screenSharers: [] })
    await Promise.resolve()
    useCallStore.setState({ screenSharers: ['ana'] })
    h.listener?.(WS) // o ouvinte do WS roda logo depois do store, no mesmo turno
    expect(h.play).toHaveBeenCalledWith('liveStart')
  })

  it('quem abriu tem som da live: toca o dele no lugar do "Live começou"', async () => {
    useCallStore.setState({ screenSharers: ['ana'] })
    h.listener?.(anaOpened)
    await vi.waitFor(() => expect(h.clip).toHaveBeenCalledWith(LIVE, 0.5))
    expect(h.play).not.toHaveBeenCalled()
  })

  it('quem ouve trocou o "Live começou" nos sons do app: vale a escolha dele', async () => {
    useAppSoundsStore.setState({
      settings: { pack: 'x', volume: 100, events: { liveStart: 'off' } }
    })
    useCallStore.setState({ screenSharers: ['ana'] })
    h.listener?.(anaOpened)
    await Promise.resolve()
    expect(h.clip).not.toHaveBeenCalled()
    expect(h.play).toHaveBeenCalledWith('liveStart')
  })

  it('desligar remove os ouvintes', () => {
    stop()
    expect(h.listener).toBeNull()
    stop = startScreenSounds()
  })
})
