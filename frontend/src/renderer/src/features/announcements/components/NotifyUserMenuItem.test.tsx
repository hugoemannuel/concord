import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const mockState = vi.hoisted(() => ({
  canManage: true,
  meId: 'me-1'
}))

vi.mock('../store/avisosStore', () => ({
  useAvisosStore: (selector: (s: { canManage: boolean }) => unknown) =>
    selector({ canManage: mockState.canManage })
}))

vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (selector: (s: { user: { id: string } | null }) => unknown) =>
    selector({ user: { id: mockState.meId } })
}))

import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import NotifyUserMenuItem from './NotifyUserMenuItem'

const render = (over: Partial<Parameters<typeof NotifyUserMenuItem>[0]> = {}): string =>
  renderToStaticMarkup(
    <NotifyUserMenuItem
      userId="u2"
      name="Bruno"
      username="bruno"
      itemClass="item"
      close={() => {}}
      {...over}
    />
  )

describe('NotifyUserMenuItem', () => {
  it('mostra Notificar para o time tech em outro usuário comum', () => {
    mockState.canManage = true
    expect(render()).toContain('Notificar')
  })

  it('oculta fora do time tech, no próprio perfil ou em bots', () => {
    mockState.canManage = false
    expect(render()).toBe('')

    mockState.canManage = true
    expect(render({ userId: 'me-1' })).toBe('')
    expect(render({ isBot: true })).toBe('')
    expect(render({ userId: SALINHA_BOT_USER_ID })).toBe('')
  })
})
