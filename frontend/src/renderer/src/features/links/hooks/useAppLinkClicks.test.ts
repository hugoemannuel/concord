import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ navigate: vi.fn(), error: vi.fn(), listeners: new Map<string, (e: MouseEvent) => void>() }))
vi.mock('react', () => ({ useEffect: (fn: () => void) => fn() }))
vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: h.error } }))
vi.mock('../../servers/lib/appInviteLink', () => ({ serverOrigins: () => [] }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: { getState: () => ({ servers: [{ id: '11111111-2222-4333-8444-555555555555' }], serversLoaded: true }) }
}))

import { useAppLinkClicks } from './useAppLinkClicks'

const WEB = 'https://app-salinha.bhrx.com.br'
const MINE = '/servers/11111111-2222-4333-8444-555555555555'
const FOREIGN = '/servers/99999999-2222-4333-8444-555555555555'

/** O que o clique num link faz; devolve se o app tomou conta dele. */
function click(href: string): boolean {
  const preventDefault = vi.fn()
  const target = { closest: () => ({ href }) }
  const e = { target, button: 0, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false, preventDefault }
  h.listeners.get('click')?.(e as unknown as MouseEvent)
  return preventDefault.mock.calls.length > 0
}

beforeEach(() => {
  h.navigate.mockClear()
  h.error.mockClear()
  vi.stubGlobal('document', {
    addEventListener: (type: string, fn: (e: MouseEvent) => void) => h.listeners.set(type, fn),
    removeEventListener: vi.fn()
  })
  useAppLinkClicks()
})

describe('link da Salinha clicado no app', () => {
  it('do meu servidor abre aqui, em vez do navegador', () => {
    expect(click(WEB + MINE)).toBe(true)
    expect(h.navigate).toHaveBeenCalledWith(MINE)
  })

  it('de um servidor de que não participo: avisa e fica onde está', () => {
    expect(click(WEB + FOREIGN)).toBe(true)
    expect(h.navigate).not.toHaveBeenCalled()
    expect(h.error).toHaveBeenCalledWith('Você não faz parte deste servidor.')
  })

  it('de outro site segue para o navegador', () => {
    expect(click(`https://exemplo.com${MINE}`)).toBe(false)
    expect(h.navigate).not.toHaveBeenCalled()
  })
})
