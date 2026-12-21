import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ call: {} as Record<string, unknown> }))
const navigate = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }))
vi.mock('../store/callStore', () => ({
  useCallStore: Object.assign((select: (s: unknown) => unknown) => select(state.call), {
    getState: () => state.call
  })
}))
vi.mock('../../servers/hooks/useServerNames', () => ({ useCallNicknames: () => ({}) }))
vi.mock('./VideoFill', () => ({ default: () => <video /> }))

import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ScreenMiniPlayer from './ScreenMiniPlayer'

beforeAll(() => {
  vi.stubGlobal('document', { documentElement: {} })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '32px' }))
  vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 800 })
})

type Handlers = { onKeyDown: (e: unknown) => void }

/** Renderiza e guarda os handlers da miniatura (o render de servidor não dispara eventos). */
function render(): { html: string; handlers: Handlers | null } {
  let handlers: Handlers | null = null
  const Probe = (): ReactElement | null => {
    const el = ScreenMiniPlayer() as ReactElement<Handlers> | null
    handlers = el?.props ?? null
    return el
  }
  return { html: renderToStaticMarkup(<Probe />), handlers }
}

describe('ScreenMiniPlayer', () => {
  beforeEach(() => {
    navigate.mockClear()
    state.call = {
      status: 'active',
      type: 'group',
      conversationId: 'g1',
      serverId: null,
      channelId: null,
      participants: [{ id: 'ana', display_name: 'Ana' }],
      mediaPeers: {},
      stageVisible: false,
      watchedScreenIds: ['ana'],
      focusedScreenUserId: 'ana',
      screenStreams: { ana: {} },
      focusWatchedScreen: vi.fn(),
      stopWatchingScreen: vi.fn()
    }
  })

  it('mostra a transmissão que assisto fora da tela da chamada', () => {
    expect(render().html).toContain('transmissão de Ana')
    state.call.stageVisible = true
    expect(render().html).toBe('')
  })

  it('voltar para a chamada em grupo abre a conversa do grupo', () => {
    const { handlers } = render()
    const target = {}
    const key = (over: object): void =>
      handlers?.onKeyDown({ key: 'Enter', target, currentTarget: target, preventDefault: () => {}, ...over })
    key({ key: 'a' })
    key({ target: {} }) // Enter no X
    expect(navigate).not.toHaveBeenCalled()
    key({})
    expect(state.call.focusWatchedScreen).toHaveBeenCalledWith('ana')
    expect(navigate).toHaveBeenCalledWith('/dm/c/g1')
  })
})
