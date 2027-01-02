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
import { useLiveSizeStore } from '../store/liveSizeStore'
import ScreenMiniPlayer from './ScreenMiniPlayer'

/** No render de servidor o zustand devolve o estado inicial. */
const savedWidth = (mini: number | null): void => {
  useLiveSizeStore.getInitialState().mini = mini
}

beforeAll(() => {
  vi.stubGlobal('document', { documentElement: {} })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '32px' }))
  vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 800 })
})

type Handlers = { onKeyDown: (e: unknown) => void }
type Card = { children: [ReactElement<Handlers>, unknown, ReactElement<{ handlers: Handlers }>] }

/** Renderiza e guarda os handlers da miniatura (o render de servidor não dispara eventos). */
function render(): { html: string; handlers: Handlers | null; grip: Handlers | null } {
  let handlers: Handlers | null = null
  let grip: Handlers | null = null
  const Probe = (): ReactElement | null => {
    const el = ScreenMiniPlayer() as ReactElement<Card> | null
    handlers = el?.props.children[0].props ?? null
    grip = el?.props.children[2].props.handlers ?? null
    return el
  }
  return { html: renderToStaticMarkup(<Probe />), handlers, grip }
}

describe('ScreenMiniPlayer', () => {
  beforeEach(() => {
    navigate.mockClear()
    savedWidth(null)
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

  it('abre do tamanho que a pessoa escolheu, cabendo na janela', () => {
    expect(render().html).toContain('width:288px')
    savedWidth(500)
    expect(render().html).toContain('width:500px')
    savedWidth(5000)
    expect(render().html).toContain('width:1024px')
  })

  it('a alça muda o tamanho pelo teclado e não volta para a chamada', () => {
    const { html, grip } = render()
    expect(html).toContain('aria-label="Tamanho da miniatura"')
    const press = (key: string): void =>
      grip?.onKeyDown({ key, preventDefault: () => {}, stopPropagation: () => {} })
    press('ArrowUp')
    expect(useLiveSizeStore.getState().mini).toBe(320)
    press('Enter')
    expect(useLiveSizeStore.getState().mini).toBeNull()
    expect(navigate).not.toHaveBeenCalled()
  })
})
