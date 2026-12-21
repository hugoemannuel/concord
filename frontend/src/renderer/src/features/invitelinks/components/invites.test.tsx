import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { InviteLink, InviteName } from '../api/inviteLinks'

const state = vi.hoisted(() => ({
  server: { id: 's1' } as { id: string } | null,
  name: { saved: null as InviteName | null, failed: false },
  links: { links: null as InviteLink[] | null, failed: false }
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (pick: (s: { currentServer: { id: string } | null }) => unknown) => pick({ currentServer: state.server })
}))
vi.mock('../hooks/useInviteName', async (original) => ({
  ...(await original<typeof import('../hooks/useInviteName')>()),
  useSavedInviteName: () => ({ ...state.name, setSaved: () => {}, reload: () => {} })
}))
vi.mock('../hooks/useInviteLinks', () => ({
  useInviteLinks: () => ({ ...state.links, now: Date.UTC(2026, 11, 21), reload: () => {}, revoke: async () => {}, create: async () => null })
}))
vi.mock('../../friends/components/ConfirmModal', () => ({ default: () => null }))

import InvitesSection from './InvitesSection'
import ServerNameLink from './ServerNameLink'
import TimedInviteBox, { TimedInviteForm, TimedInvitePanel } from './TimedInviteBox'

const link = (patch: Partial<InviteLink> = {}): InviteLink => ({
  id: 'l1',
  code: 'ABCDEFGH23',
  created_by: 'ana',
  creator_name: 'Ana',
  max_uses: 10,
  uses: 3,
  expires_at: '2026-12-21T05:00:00Z',
  created_at: '2026-12-20T00:00:00Z',
  ...patch
})

afterEach(() => {
  state.server = { id: 's1' }
  state.name = { saved: null, failed: false }
  state.links = { links: null, failed: false }
})

describe('Configurações › Convites', () => {
  const html = (): string => renderToStaticMarkup(<InvitesSection />)

  it('sem servidor, nada', () => {
    state.server = null
    expect(html()).toBe('')
  })

  it('sem link próprio: o campo com o começo do link e o salvar travado', () => {
    state.name = { saved: { name: '', changes_left: 5 }, failed: false }
    state.links = { links: [], failed: false }
    const out = html()
    expect(out).toContain('app-salinha.bhrx.com.br/convite/')
    expect(out).toMatch(/disabled=""[^>]*>Salvar link/)
    expect(out).not.toContain('Tirar link próprio')
    expect(out).toContain('Nenhum convite com validade ativo')
  })

  it('com link próprio e convites: quem criou, usos, prazo e as ações com nome', () => {
    state.name = { saved: { name: 'turma-da-bia', changes_left: 4 }, failed: false }
    state.links = { links: [link()], failed: false }
    const out = html()
    expect(out).toContain('>https://app-salinha.bhrx.com.br/convite/turma-da-bia<')
    expect(out).toContain('Tirar link próprio')
    expect(out).toContain('Criado por Ana')
    expect(out).toContain('3 de 10 usos')
    expect(out).toContain('Vence em 5 h')
    expect(out).toContain('aria-label="Revogar o convite ABCDEFGH23"')
  })

  it('falhou: oferece tentar de novo', () => {
    state.name = { saved: null, failed: true }
    state.links = { links: null, failed: true }
    expect(html().match(/Tentar de novo/g)).toHaveLength(2)
  })
})

describe('modal de convidar', () => {
  it('mostra o link próprio só quando existe', () => {
    expect(renderToStaticMarkup(<ServerNameLink serverId="s1" />)).toBe('')
    state.name = { saved: { name: 'turma', changes_left: 5 }, failed: false }
    expect(renderToStaticMarkup(<ServerNameLink serverId="s1" />)).toContain('/convite/turma')
  })

  it('meus links ativos: copiar e revogar, sem dizer de quem são', () => {
    const html = (): string => renderToStaticMarkup(<TimedInvitePanel serverId="s1" />)
    expect(html()).not.toContain('Seus links ativos')
    state.links = { links: [link()], failed: false }
    expect(html()).toContain('Seus links ativos — 1')
    expect(html()).not.toContain('Criado por')
    state.links = { links: null, failed: true }
    expect(html()).toContain('Não foi possível carregar os seus links ativos.')
  })

  it('começa fechado e o formulário tem todas as opções', () => {
    expect(renderToStaticMarkup(<TimedInviteBox serverId="s1" />)).toContain('Criar link com validade')
    const form = renderToStaticMarkup(<TimedInviteForm onCreate={async () => null} />)
    for (const label of ['30 minutos', '1 hora', '6 horas', '12 horas', '1 dia', '7 dias', 'Nunca', 'Sem limite', '1 uso', '100 usos'])
      expect(form).toContain(`>${label}<`)
  })
})
