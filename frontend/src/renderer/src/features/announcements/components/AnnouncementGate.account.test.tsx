import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O render estático não roda efeitos e lê o estado inicial dos stores: aqui
// eles vêm de fora, e o Modal sem portal.
const h = vi.hoisted(() => ({
  accessToken: 'token' as string | null,
  user: null as { created_at?: string } | null,
  anonymous: false,
  list: [] as unknown[],
  typing: false,
  watching: false,
  arriving: false,
  welcoming: false
}))
vi.mock('../../../app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ accessToken: h.accessToken, user: h.user })
}))
vi.mock('../../guests/store/guestSessionStore', () => ({
  useGuestSessionStore: (pick: (s: unknown) => unknown) => pick({ anonymous: h.anonymous })
}))
vi.mock('../store/avisosStore', () => ({ useAvisosStore: (pick: (s: unknown) => unknown) => pick({ list: h.list }) }))
vi.mock('../hooks/useAvisosSync', () => ({ useAvisosSync: vi.fn() }))
vi.mock('../hooks/useTyping', () => ({ useTyping: () => h.typing }))
vi.mock('../../settings/store/themeStore', async (original) => ({
  ...(await original<object>()),
  useThemeStore: (pick: (s: unknown) => unknown) => pick({ seasonal: false })
}))
vi.mock('../../retrospectiva/store/retrospectivaStore', async (original) => ({
  ...(await original<object>()),
  useRetrospectivaStore: (pick: (s: unknown) => unknown) => pick({ year: 2026, story: null, loading: h.watching })
}))
vi.mock('../../oficial/store/officialServerStore', () => ({
  useOfficialServerStore: (pick: (s: unknown) => unknown) => pick({ introOpen: h.arriving })
}))
vi.mock('../../boasvindas/store/boasVindasStore', () => ({
  useBoasVindasStore: (pick: (s: unknown) => unknown) => pick({ open: h.welcoming ? { serverId: 's1', mode: 'entry' } : null })
}))
vi.mock('../../../shared/ui/Modal', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))

import AnnouncementGate from './AnnouncementGate'

const aviso = {
  id: 'a1',
  title: 'Manutenção hoje',
  text: 'Voltamos às 22h.',
  image_url: '',
  button_label: 'Ver o rank',
  button_target: 'app:ranking',
  created_at: '2026-12-11T10:00:00Z',
  expires_at: '2999-01-01T00:00:00Z'
}
const render = (): string => renderToStaticMarkup(<AnnouncementGate fallback={<p>votação</p>} />)

describe('AnnouncementGate', () => {
  beforeEach(() => 
    Object.assign(h, {
      accessToken: 'token',
      user: { created_at: '2026-11-01T12:00:00Z' },
      anonymous: false,
      list: [aviso],
      typing: false,
      watching: false,
      arriving: false,
      welcoming: false
    })
  )

  it('o aviso do time passa na frente dos anúncios do app', () => {
    expect(render()).toContain('Manutenção hoje')
    expect(render()).not.toContain('Chegou o rank global')
  })

  it('sem aviso pendente, o anúncio do app', () => {
    h.list = []
    expect(render()).toContain('Chegou o rank global de servidores')
  })

  it('conta nova pula o que já existia quando ela entrou', () => {
    Object.assign(h, { list: [], user: { created_at: '2026-12-27T15:00:00Z' } })
    expect(render()).not.toContain('Chegou o rank global')
    expect(render()).toContain('servidores de jogos')
  })

  // Entre guardar os tokens e a conta chegar do servidor não dá para saber se é nova.
  it('logado, mas com a conta ainda chegando: nenhum anúncio (nem a votação) pisca', () => {
    Object.assign(h, { list: [], user: null })
    expect(render()).toBe('')
  })

  it('conta ainda chegando não segura o aviso do time', () => {
    h.user = null
    expect(render()).toContain('Manutenção hoje')
  })

  it('digitando, espera', () => {
    h.typing = true
    expect(render()).toBe('')
  })

  it('com a retrospectiva na tela (ou abrindo), espera ela fechar', () => {
    h.watching = true
    expect(render()).toBe('')
  })

  // O botão navegaria para fora da call isolada e derrubaria o visitante.
  it('visitante sem conta não recebe aviso nem anúncio', () => {
    h.anonymous = true
    expect(render()).toBe('<p>votação</p>')
  })

  it('sem login também não', () => {
    h.accessToken = null
    expect(render()).toBe('<p>votação</p>')
  })

  it('na chegada a um servidor, espera: uma janela de cada vez', () => {
    for (const taken of [{ arriving: true }, { arriving: false, welcoming: true }]) {
      Object.assign(h, taken)
      expect(render()).toBe('')
    }
  })
})
