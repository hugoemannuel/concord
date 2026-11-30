import { describe, expect, it } from 'vitest'
import {
  hotkeyLabel,
  hotkeyLabels,
  isAcceleratorHotkey,
  isTypingHotkey,
  normalizeHotkey,
  parseHotkey,
  toAccelerator
} from './hotkey'

describe('parseHotkey / normalizeHotkey', () => {
  it('qualquer tecla vale sozinha ou com modificadores', () => {
    for (const ok of ['Delete', 'PageUp', 'PageDown', 'K', '1', '/', 'Space', 'num5', 'Pause'])
      expect(normalizeHotkey(ok)).toBe(ok)
    expect(normalizeHotkey('Shift+K')).toBe('Shift+K')
    expect(normalizeHotkey('Shift+1')).toBe('Shift+1')
    expect(normalizeHotkey('Ctrl+Alt+Shift+Super+F24')).toBe('Ctrl+Alt+Shift+Super+F24')
  })

  it('deixa canônico: ordem dos modificadores, nomes e maiúsculas', () => {
    expect(normalizeHotkey('shift+ctrl+o')).toBe('Ctrl+Shift+O')
    expect(normalizeHotkey('Control+Alt+F12')).toBe('Ctrl+Alt+F12')
    expect(normalizeHotkey('CmdOrCtrl+Shift+Up')).toBe('Ctrl+Shift+Up')
    expect(normalizeHotkey('Super+Alt+Return')).toBe('Alt+Super+Enter')
    expect(normalizeHotkey('ArrowDown')).toBe('Down')
    expect(normalizeHotkey('pgup')).toBe('PageUp')
    expect(normalizeHotkey('NUM7')).toBe('num7')
    expect(normalizeHotkey('ç')).toBe('Ç')
  })

  it('Esc, só modificador, duas teclas, repetido, vazio e lixo não valem', () => {
    for (const bad of [
      'Escape',
      'Esc',
      'Shift+Escape',
      'Shift',
      'Ctrl+Alt',
      'Ctrl+',
      '',
      '+',
      'A+B',
      'Ctrl+Ctrl+K',
      'AltGr+A',
      'F25',
      'Dead',
      'ß'
    ])
      expect(normalizeHotkey(bad)).toBeNull()
    expect(normalizeHotkey(42)).toBeNull()
    expect(parseHotkey(null)).toBeNull()
  })

  it('compatível: todo atalho que os gravadores antigos salvavam continua igual', () => {
    // Atalhos do app (padrões e o que o gravador antigo gerava).
    for (const saved of [
      'Ctrl+K',
      'Ctrl+/',
      'Ctrl+,',
      'Alt+Up',
      'Alt+Shift+Down',
      'Ctrl+Alt+Shift+Down',
      'Ctrl+Shift+M',
      'Ctrl+Shift+D',
      'Ctrl+Shift+U',
      'F9',
      'Shift+Tab',
      'Shift+PageUp',
      "Ctrl+'",
      'Ctrl+`',
      'Alt+Backspace',
      'Ctrl+Space',
      'Ctrl+Enter'
    ])
      expect(normalizeHotkey(saved)).toBe(saved)
    // Atalho do overlay (canônico antigo).
    for (const saved of ['Shift+Tab', 'Ctrl+Shift+O', 'Alt+num7', 'Alt+Super+Enter', 'Ctrl+numadd'])
      expect(normalizeHotkey(saved)).toBe(saved)
  })
})

describe('hotkeyLabels', () => {
  it('nomes em pt-BR legíveis para as teclas novas', () => {
    expect(hotkeyLabels('PageUp', false)).toEqual(['Page Up'])
    expect(hotkeyLabels('PageDown', false)).toEqual(['Page Down'])
    expect(hotkeyLabels('num1', false)).toEqual(['Num 1'])
    expect(hotkeyLabels('Shift+numadd', false)).toEqual(['Shift', 'Num +'])
    expect(hotkeyLabels('Space', false)).toEqual(['Espaço'])
    expect(hotkeyLabels('Capslock', false)).toEqual(['Caps Lock'])
    expect(hotkeyLabels('Super+K', false)).toEqual(['Win', 'K'])
  })

  it('Windows: nomes; macOS: símbolos; setas viram setas', () => {
    expect(hotkeyLabels('Ctrl+Alt+Shift+Down', false)).toEqual(['Ctrl', 'Alt', 'Shift', '↓'])
    expect(hotkeyLabels('Ctrl+Alt+Shift+Down', true)).toEqual(['⌘', '⌥', '⇧', '↓'])
  })

  it('rótulo numa linha e valor estranho como veio', () => {
    expect(hotkeyLabel('Ctrl+PageDown')).toBe('Ctrl+Page Down')
    expect(hotkeyLabel('Shift+Tab')).toBe('Shift+Tab')
    expect(hotkeyLabels('Sem atalho', false)).toEqual(['Sem atalho'])
  })
})

describe('isTypingHotkey', () => {
  it('sem Ctrl/Alt/Super, tecla que escreve ou edita texto é "de digitar"', () => {
    for (const b of ['K', '1', 'Shift+1', '/', 'Space', 'Delete', 'Backspace', 'PageUp', 'Up', 'num5', 'Ç'])
      expect(isTypingHotkey(b)).toBe(true)
  })

  it('teclas F, de mídia, de trava e combinações com Ctrl/Alt/Super não são', () => {
    for (const b of ['F9', 'Shift+F2', 'Pause', 'VolumeMute', 'Capslock', 'Ctrl+K', 'Alt+1', 'Super+Delete'])
      expect(isTypingHotkey(b)).toBe(false)
  })
})

describe('accelerator do Electron', () => {
  it('Ctrl vira CommandOrControl só quando pedido', () => {
    expect(toAccelerator('Ctrl+Shift+M', true)).toBe('CommandOrControl+Shift+M')
    expect(toAccelerator('Ctrl+Shift+M', false)).toBe('Ctrl+Shift+M')
    expect(toAccelerator('PageDown', true)).toBe('PageDown')
    expect(toAccelerator('Alt+num7', false)).toBe('Alt+num7')
  })

  it('tecla que o accelerator não representa: null', () => {
    expect(toAccelerator('Pause', true)).toBeNull()
    expect(toAccelerator('Ctrl+Ç', true)).toBeNull()
    expect(toAccelerator('lixo', true)).toBeNull()
    expect(isAcceleratorHotkey('ContextMenu')).toBe(false)
    expect(isAcceleratorHotkey('Shift+Tab')).toBe(true)
  })
})
