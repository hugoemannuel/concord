import { describe, expect, it } from 'vitest'
import {
  acceptsMainFire,
  canRunShortcut,
  windowKeyOutcome,
  yieldsToTextField,
  type ShortcutGateState
} from './shortcutGate'

const free: ShortcutGateState = {
  recording: false,
  ownedByMain: false,
  settingsOpen: false,
  overlayOpen: false
}

describe('canRunShortcut', () => {
  it('vale com o app livre', () => {
    expect(canRunShortcut('toggleMute', false, free)).toBe(true)
    expect(canRunShortcut('nextChannel', false, free)).toBe(true)
  })

  it('gravando, com a ação no main ou nas configurações, não vale', () => {
    expect(canRunShortcut('toggleMute', false, { ...free, recording: true })).toBe(false)
    expect(canRunShortcut('toggleMute', false, { ...free, ownedByMain: true })).toBe(false)
    expect(canRunShortcut('quickSwitcher', false, { ...free, settingsOpen: true })).toBe(false)
  })

  it('com a busca ou a lista por cima, só a navegação para', () => {
    const open = { ...free, overlayOpen: true }
    expect(canRunShortcut('nextServer', false, open)).toBe(false)
    expect(canRunShortcut('quickSwitcher', false, open)).toBe(true)
    expect(canRunShortcut('shortcutsList', false, open)).toBe(true)
  })

  it('tecla segurada repete só a navegação', () => {
    expect(canRunShortcut('nextChannel', true, free)).toBe(true)
    expect(canRunShortcut('quickSwitcher', true, free)).toBe(false)
    expect(canRunShortcut('toggleMute', true, free)).toBe(false)
  })
})

describe('yieldsToTextField', () => {
  it('num campo de texto, atalho de digitar deixa a tecla para o campo', () => {
    for (const b of ['Delete', 'PageUp', 'K', 'Shift+1', 'Space']) expect(yieldsToTextField(b, true)).toBe(true)
  })

  it('teclas F, Ctrl/Alt/Super e mouse continuam disparando no campo', () => {
    for (const b of ['F9', 'Ctrl+K', 'Alt+Up', 'Super+Delete', 'Mouse3'])
      expect(yieldsToTextField(b, true)).toBe(false)
  })

  it('fora de campo de texto (ou sem atalho) nunca cede', () => {
    expect(yieldsToTextField('Delete', false)).toBe(false)
    expect(yieldsToTextField(null, true)).toBe(false)
  })
})

describe('windowKeyOutcome (tecla de atalho apertada na janela)', () => {
  it('pode rodar: roda', () => {
    expect(windowKeyOutcome('Delete', false, false, true)).toBe('run')
  })

  it('num campo de texto, atalho de digitar fica com o campo', () => {
    expect(windowKeyOutcome('Delete', true, false, true)).toBe('ignore')
    expect(windowKeyOutcome('Ctrl+K', true, false, true)).toBe('run')
  })

  it('com o main (hook global): segura a tecla, mas quem dispara é ele', () => {
    expect(windowKeyOutcome('Delete', false, true, false)).toBe('hold')
  })

  it('não pode rodar agora (gravando, configurações...): deixa a tecla em paz', () => {
    expect(windowKeyOutcome('Ctrl+K', false, false, false)).toBe('ignore')
  })
})

describe('acceptsMainFire (atalho global que o main disparou)', () => {
  it('fora de campo e sem gravação: roda', () => {
    expect(acceptsMainFire('Delete', false, false)).toBe(true)
  })

  it('gravando um atalho (em qualquer tela): ignora', () => {
    expect(acceptsMainFire('M', false, true)).toBe(false)
    expect(acceptsMainFire('Ctrl+Shift+M', false, true)).toBe(false)
  })

  it('janela na frente com foco num campo: atalho de digitar fica com o campo', () => {
    expect(acceptsMainFire('Delete', true, false)).toBe(false)
    expect(acceptsMainFire('Ctrl+Shift+M', true, false)).toBe(true)
  })
})
