import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.stubGlobal('window', {})
const prefs = vi.hoisted(() => ({ shortcut: 'Shift+Tab', setShortcut: (): void => {} }))
vi.mock('../store/overlayPrefsStore', () => ({
  useOverlayPrefsStore: (select: (s: typeof prefs) => unknown) => select(prefs)
}))

import OverlayShortcutField from './OverlayShortcutField'

describe('OverlayShortcutField', () => {
  it('mostra o atalho com nome legível num botão de verdade, com a ajuda', () => {
    prefs.shortcut = 'Ctrl+PageDown'
    const html = renderToStaticMarkup(<OverlayShortcutField disabled={false} />)
    expect(html).toContain('<button')
    expect(html).toContain('Page Down')
    expect(html).toContain('Durante o jogo, Ctrl+Page Down liga o modo de mover')
  })

  it('tecla de digitar sozinha: avisa que o jogo deixa de receber', () => {
    prefs.shortcut = 'T'
    const html = renderToStaticMarkup(<OverlayShortcutField disabled={false} />)
    expect(html).toContain('essa tecla não chega ao jogo')
  })

  it('overlay desligado: campo bloqueado', () => {
    const html = renderToStaticMarkup(<OverlayShortcutField disabled />)
    expect(html).toMatch(/<button[^>]*disabled/)
  })
})
