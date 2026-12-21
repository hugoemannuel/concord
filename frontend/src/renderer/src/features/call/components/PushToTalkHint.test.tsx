import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const state = vi.hoisted(() => ({
  call: { muted: false, canSpeak: true },
  prefs: { mode: 'push', binding: 'V' as string | null, releaseMs: 200 },
  key: { open: false }
}))
type Selector = (s: unknown) => unknown
vi.mock('../store/callStore', () => ({ useCallStore: (sel: Selector) => sel(state.call) }))
vi.mock('../store/pushToTalkStore', () => ({ usePushToTalkStore: () => state.prefs }))
vi.mock('../store/talkKeyStore', () => ({ useTalkKeyStore: (sel: Selector) => sel(state.key) }))

import PushToTalkHint from './PushToTalkHint'

const text = (): string =>
  renderToStaticMarkup(<PushToTalkHint />)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

beforeEach(() => {
  state.call = { muted: false, canSpeak: true }
  state.prefs = { mode: 'push', binding: 'V', releaseMs: 200 }
  state.key = { open: false }
})

describe('PushToTalkHint', () => {
  it('não aparece na detecção de voz', () => {
    state.prefs.mode = 'voice'
    expect(text()).toBe('')
  })

  it('mostra a tecla e muda quando ela é apertada', () => {
    expect(text()).toBe('Segure V para falar')
    state.key.open = true
    expect(text()).toBe('Microfone aberto V')
  })

  it('mutado ou sem permissão de falar, apertar não abre', () => {
    state.key.open = true
    state.call.muted = true
    expect(text()).toBe('Microfone mudo: V não abre')
    state.call = { muted: false, canSpeak: false }
    expect(text()).toBe('Microfone mudo: V não abre')
  })

  it('sem tecla, diz que vale a detecção de voz', () => {
    state.prefs.binding = null
    expect(text()).toContain('vale a detecção de voz')
  })
})
