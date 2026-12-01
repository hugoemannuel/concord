import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  logged: true,
  state: { view: null as unknown, open: false },
  load: vi.fn(),
  reset: vi.fn(),
  storage: new Map<string, string>()
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) => select({ accessToken: h.logged ? 't' : null })
}))
vi.mock('../store/nameVoteStore', () => {
  const store = (select?: (s: unknown) => unknown) => {
    const s = { ...h.state, sort: 'top', message: null, busy: false }
    return select ? select(s) : s
  }
  store.getState = () => ({ load: h.load, reset: h.reset, hide: vi.fn() })
  return { useNameVoteStore: store }
})
vi.mock('../hooks/useNameVoteEvents', () => ({ useNameVoteEvents: vi.fn() }))
vi.mock('../hooks/useNameVoteLinkClicks', () => ({ useNameVoteLinkClicks: vi.fn() }))
// Sem DOM: o Modal vira só o conteúdo.
vi.mock('../../../shared/ui/Modal', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))

import { renderToStaticMarkup } from 'react-dom/server'
import { dismissKey } from '../lib/nameVote'
import NameVoteGate from './NameVoteGate'

const view = {
  ends_at: '2026-12-16T02:59:00Z',
  closed: false,
  options: [],
  total: 0,
  my_vote: null,
  my_suggestions: 0,
  can_moderate: false
}

beforeEach(() => {
  h.logged = true
  h.state = { view, open: false }
  h.storage.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => h.storage.get(k) ?? null,
    setItem: (k: string, v: string) => h.storage.set(k, v)
  })
})

const html = (): string => renderToStaticMarkup(<NameVoteGate />)

describe('NameVoteGate', () => {
  it('abre a votação para quem ainda não viu', () => {
    expect(html()).toContain('Qual vai ser o novo nome da Salinha?')
  })

  it('não reabre depois de visto, a não ser pelo card', () => {
    h.storage.set(dismissKey(view.ends_at), 'x')
    expect(html()).toBe('')
    h.state = { view, open: true }
    expect(html()).toContain('Qual vai ser o novo nome da Salinha?')
  })

  it('sem votação ou sem login, nada', () => {
    h.state = { view: null, open: false }
    expect(html()).toBe('')
    h.state = { view, open: false }
    h.logged = false
    expect(html()).toBe('')
  })
})
