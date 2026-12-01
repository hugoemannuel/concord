import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ show: vi.fn(), listeners: new Map<string, (e: MouseEvent) => void>() }))
vi.mock('react', () => ({ useEffect: (fn: () => void) => fn() }))
vi.mock('../store/nameVoteStore', () => ({ useNameVoteStore: { getState: () => ({ show: h.show }) } }))

import { useNameVoteLinkClicks } from './useNameVoteLinkClicks'

class FakeAnchor {
  constructor(public href: string) {}
  closest(): FakeAnchor {
    return this
  }
}

function fire(href: string, over: Partial<MouseEvent> = {}): { prevented: boolean } {
  const out = { prevented: false }
  const e = {
    target: new FakeAnchor(href),
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    preventDefault: () => (out.prevented = true),
    ...over
  }
  h.listeners.get('click')?.(e as unknown as MouseEvent)
  return out
}

beforeEach(() => {
  h.show.mockClear()
  h.listeners.clear()
  vi.stubGlobal('Element', FakeAnchor)
  vi.stubGlobal('HTMLAnchorElement', FakeAnchor)
  vi.stubGlobal('document', {
    addEventListener: (type: string, fn: (e: MouseEvent) => void) => h.listeners.set(type, fn),
    removeEventListener: vi.fn()
  })
})

describe('useNameVoteLinkClicks', () => {
  it('clique simples no link do convite abre o modal no lugar do navegador', () => {
    useNameVoteLinkClicks(true)
    expect(fire('https://s.exemplo/votacao-nome').prevented).toBe(true)
    expect(h.show).toHaveBeenCalledOnce()
  })

  it('outro link ou Ctrl+clique segue o caminho normal', () => {
    useNameVoteLinkClicks(true)
    expect(fire('https://site.com').prevented).toBe(false)
    expect(fire('https://s.exemplo/votacao-nome', { ctrlKey: true }).prevented).toBe(false)
    expect(h.show).not.toHaveBeenCalled()
  })

  it('sem login não escuta', () => {
    useNameVoteLinkClicks(false)
    expect(h.listeners.size).toBe(0)
  })
})
