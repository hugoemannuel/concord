import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ serverId: 's1' as string | undefined, pending: {} as Record<string, unknown[]> }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (select: (s: unknown) => unknown) => select({ currentServer: h.serverId ? { id: h.serverId } : null })
}))
vi.mock('../store/joinRequestsStore', () => ({
  useJoinRequestsStore: Object.assign((select: (s: unknown) => unknown) => select({ pending: h.pending }), {
    getState: () => ({ load: () => Promise.resolve() })
  })
}))
vi.mock('../../../shared/ui/Avatar', () => ({ default: () => null }))

import { renderToStaticMarkup } from 'react-dom/server'
import JoinRequestsSection from './JoinRequestsSection'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '' }
const render = (): string => renderToStaticMarkup(<JoinRequestsSection />)

describe('JoinRequestsSection', () => {
  it('carregando: esqueleto', () => {
    h.pending = {}
    expect(render()).toContain('Carregando')
  })

  it('carregado: explicação e a lista', () => {
    h.pending = { s1: [bia] }
    const html = render()
    expect(html).toContain('pediram para entrar')
    expect(html).toContain('Bia')
  })

  it('sem servidor aberto: nada', () => {
    h.serverId = undefined
    expect(render()).toBe('')
  })
})
