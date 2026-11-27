import { describe, expect, it } from 'vitest'
import { canRunShortcut, type ShortcutGateState } from './shortcutGate'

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
