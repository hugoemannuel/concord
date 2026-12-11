import { afterEach, describe, expect, it, vi } from 'vitest'

const captured = vi.hoisted(() => ({
  onContextMenu: undefined as ((e: unknown) => void) | undefined,
  onFocus: undefined as (() => void) | undefined,
  onClick: undefined as (() => void) | undefined
}))

vi.mock('./ParticipantTile', () => ({
  default: (props: {
    onContextMenu?: (e: unknown) => void
    onFocus?: () => void
    onClick?: () => void
    action?: React.ReactNode
  }) => {
    captured.onContextMenu = props.onContextMenu
    captured.onFocus = props.onFocus
    captured.onClick = props.onClick
    return <div data-participant="">{props.action}</div>
  }
}))

vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user?: { id: string } }) => unknown) => sel({ user: { id: 'eu' } })
}))

const callActions = vi.hoisted(() => ({
  watchScreen: vi.fn(),
  stopWatchingScreen: vi.fn(),
  setFocusedScreenUser: vi.fn()
}))

vi.mock('../store/callStore', () => ({
  useCallStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({
      muted: false,
      deafened: false,
      screenWatchers: {},
      ...callActions
    })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import * as userMenuStore from '../../profile/store/userMenuStore'
import { MeTile, ScreenTile } from './StageTiles'

describe('StageTiles: menu próprio no palco', () => {
  afterEach(() => {
    captured.onContextMenu = undefined
    captured.onFocus = undefined
    captured.onClick = undefined
    vi.restoreAllMocks()
  })

  it('MeTile passa onContextMenu com allowSelf para o próprio usuário se liberar na chamada', () => {
    const spy = vi.spyOn(userMenuStore, 'userMenuHandler')
    renderToStaticMarkup(
      <MeTile info={{ id: 'eu', username: 'eu', display_name: 'Eu' }} size="md" />
    )
    expect(spy).toHaveBeenCalledWith('eu', 'Eu', 'eu', 'eu', { allowSelf: true })
    expect(typeof captured.onContextMenu).toBe('function')
  })

  it('ScreenTile não assistida mostra botão Assistir transmissão; assistida em fill passa onFocus', () => {
    const user = { id: 'ana', username: 'ana', display_name: 'Ana' }
    const unwatched = renderToStaticMarkup(
      <ScreenTile entry={{ userId: 'ana', stream: null, local: false, watching: false }} user={user} size="md" />
    )
    expect(unwatched).toContain('Assistir transmissão')

    renderToStaticMarkup(
      <ScreenTile entry={{ userId: 'ana', stream: null, local: false, watching: true }} user={user} size="fill" />
    )
    captured.onFocus?.()
    expect(callActions.setFocusedScreenUser).toHaveBeenCalledWith('ana')
    captured.onClick?.()
    expect(callActions.setFocusedScreenUser).toHaveBeenCalledWith('ana')

    captured.onFocus = undefined
    renderToStaticMarkup(
      <ScreenTile entry={{ userId: 'ana', stream: null, local: false, watching: true }} user={user} size="md" />
    )
    expect(captured.onFocus).toBeUndefined()
  })
})
