import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const state = vi.hoisted(() => {
  vi.stubGlobal('window', {})
  return {
    prefs: { mode: 'voice', binding: null as string | null, releaseMs: 200 },
    key: { held: false, hook: null as string | null }
  }
})
type Selector = (s: unknown) => unknown
vi.mock('../store/pushToTalkStore', () => ({
  usePushToTalkStore: (sel: Selector) => sel(state.prefs)
}))
vi.mock('../store/talkKeyStore', () => ({ useTalkKeyStore: (sel: Selector) => sel(state.key) }))
vi.mock('./SensitivityMeter', () => ({ default: () => null }))

import VoiceInputMode from './VoiceInputMode'

const render = (): string => renderToStaticMarkup(<VoiceInputMode />)

beforeEach(() => {
  state.prefs = { mode: 'voice', binding: null, releaseMs: 200 }
  state.key = { held: false, hook: null }
  vi.stubGlobal('window', {})
})

describe('VoiceInputMode', () => {
  it('detecção de voz: a sensibilidade, sem os ajustes da tecla', () => {
    const html = render()
    expect(html).toMatch(/value="voice"[^>]*checked=""|checked=""[^>]*value="voice"/)
    expect(html).toContain('Sensibilidade')
    expect(html).not.toContain('Atraso ao soltar')
  })

  it('apertar para falar sem tecla: pede uma e diz o que vale até lá', () => {
    state.prefs.mode = 'push'
    const html = render()
    expect(html).toContain('Escolher tecla')
    expect(html).toContain('Até lá, vale a detecção de voz')
    expect(html).not.toContain('Sensibilidade')
    expect(html).not.toContain('Segure a tecla para testar')
  })

  it('com tecla: mostra onde vale, o teste e o atraso', () => {
    vi.stubGlobal('window', { api: { pushToTalk: {} } })
    state.prefs = { mode: 'push', binding: 'F8', releaseMs: 440 }
    state.key = { held: false, hook: 'ok' }
    const html = render()
    expect(html).toContain('F8')
    expect(html).toContain('Vale também durante o jogo')
    expect(html).toContain('Segure a tecla para testar.')
    expect(html).toContain('440 ms')
    state.key.held = true
    expect(render()).toContain('Tecla apertada: o microfone abre.')
  })
})
