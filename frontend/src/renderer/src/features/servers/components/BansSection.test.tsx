import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  serverId: 's1' as string | undefined,
  bans: null as unknown,
  failed: false,
  records: [] as unknown[]
}))
vi.mock('../store/serverStore', () => ({
  useServerStore: (select: (s: unknown) => unknown) => select({ currentServer: h.serverId ? { id: h.serverId } : null })
}))
vi.mock('../hooks/useBans', () => ({
  useBans: () => ({ bans: h.bans, failed: h.failed, retry: () => {}, drop: () => {} })
}))
vi.mock('../../conduta/store/conductRecordsStore', () => ({
  useConductRecordsStore: Object.assign((select: (s: unknown) => unknown) => select({ byServer: { s1: h.records } }), {
    getState: () => ({ load: () => Promise.resolve(), withdraw: () => Promise.resolve() })
  })
}))
vi.mock('../../../shared/ui/Avatar', () => ({ default: () => null }))
vi.mock('../../../shared/ui/Modal', () => ({ default: () => null }))

import { renderToStaticMarkup } from 'react-dom/server'
import BansSection from './BansSection'

const ban = { server_id: 's1', user_id: 'u1', username: 'bia', display_name: 'Bia', reason: 'spam', created_at: '' }
const render = (): string => renderToStaticMarkup(<BansSection />)

describe('BansSection', () => {
  it('lista os banidos com o motivo e marca quem tem registro', () => {
    h.bans = [ban, { ...ban, user_id: 'u2', display_name: 'Caio', reason: null }]
    h.records = [{ id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', action: 'ban', reason: 'spam', created_at: '2026-12-14T15:00:00Z', hidden: false, proof_ids: [] }]
    const html = render()
    expect(html).toContain('Motivo: spam')
    expect(html).toContain('Sem motivo informado')
    expect(html.match(/Com registro de má conduta/g)).toHaveLength(1)
    expect(html).toContain('Registros de má conduta')
  })
  it('carregando, vazio e falha', () => {
    h.records = []
    h.bans = null
    expect(render()).toContain('Carregando banimentos')
    h.bans = []
    expect(render()).toContain('Ninguém está banido deste servidor.')
    h.failed = true
    expect(render()).toContain('Tentar de novo')
    h.failed = false
  })
  it('sem servidor aberto', () => {
    h.serverId = undefined
    expect(render()).toContain('Abra um servidor primeiro.')
    h.serverId = 's1'
  })
})
