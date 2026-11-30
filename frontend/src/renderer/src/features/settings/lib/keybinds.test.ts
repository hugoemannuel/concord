import { describe, expect, it } from 'vitest'
import {
  bindingFromKeyEvent,
  bindingFromMouseButton,
  bindingLabels,
  isMouseBinding,
  isValidBinding,
  mouseButtonFromHook,
  mouseButtonOf,
  toElectronAccelerator,
  type KeyEventLike
} from './keybinds'

const ev = (
  key: string,
  code: string,
  mods: Partial<Omit<KeyEventLike, 'key' | 'code'>> = {}
): KeyEventLike => ({
  key,
  code,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods
})

describe('bindingFromKeyEvent', () => {
  it('monta o atalho com os modificadores sempre na mesma ordem', () => {
    expect(bindingFromKeyEvent(ev('K', 'KeyK', { ctrlKey: true }), false)).toBe('Ctrl+K')
    expect(bindingFromKeyEvent(ev('M', 'KeyM', { shiftKey: true, ctrlKey: true }), false)).toBe(
      'Ctrl+Shift+M'
    )
    expect(
      bindingFromKeyEvent(
        ev('ArrowDown', 'ArrowDown', { shiftKey: true, altKey: true, ctrlKey: true }),
        false
      )
    ).toBe('Ctrl+Alt+Shift+Down')
  })

  it('no Mac, Cmd conta como Ctrl', () => {
    expect(bindingFromKeyEvent(ev('k', 'KeyK', { metaKey: true }), true)).toBe('Ctrl+K')
  })

  it('pontuação vale pelo caractere (funciona no ABNT2 e no US)', () => {
    expect(bindingFromKeyEvent(ev('/', 'Slash', { ctrlKey: true }), false)).toBe('Ctrl+/')
    expect(bindingFromKeyEvent(ev('/', 'IntlRo', { ctrlKey: true }), false)).toBe('Ctrl+/')
    expect(bindingFromKeyEvent(ev(',', 'Comma', { ctrlKey: true }), false)).toBe('Ctrl+,')
  })

  it('qualquer tecla vale sozinha: Delete, Page Up/Down, letra, seta', () => {
    expect(bindingFromKeyEvent(ev('F9', 'F9'), false)).toBe('F9')
    expect(bindingFromKeyEvent(ev('Delete', 'Delete'), false)).toBe('Delete')
    expect(bindingFromKeyEvent(ev('PageUp', 'PageUp'), false)).toBe('PageUp')
    expect(bindingFromKeyEvent(ev('PageDown', 'PageDown'), false)).toBe('PageDown')
    expect(bindingFromKeyEvent(ev('m', 'KeyM'), false)).toBe('M')
    expect(bindingFromKeyEvent(ev('ArrowUp', 'ArrowUp'), false)).toBe('Up')
  })

  it('Shift com qualquer tecla, inclusive número', () => {
    expect(bindingFromKeyEvent(ev('M', 'KeyM', { shiftKey: true }), false)).toBe('Shift+M')
    expect(bindingFromKeyEvent(ev('!', 'Digit1', { shiftKey: true }), false)).toBe('Shift+1')
    expect(bindingFromKeyEvent(ev('Tab', 'Tab', { shiftKey: true }), false)).toBe('Shift+Tab')
  })

  it('Esc, modificadores soltos e teclas mortas não viram atalho', () => {
    expect(bindingFromKeyEvent(ev('Escape', 'Escape', { ctrlKey: true }), false)).toBeNull()
    expect(bindingFromKeyEvent(ev('Escape', 'Escape'), false)).toBeNull()
    expect(bindingFromKeyEvent(ev('Control', 'ControlLeft', { ctrlKey: true }), false)).toBeNull()
    expect(bindingFromKeyEvent(ev('Dead', 'BracketLeft', { ctrlKey: true }), false)).toBeNull()
  })
})

describe('botões do mouse', () => {
  it('meio e laterais viram atalho; esquerdo e direito não', () => {
    expect(bindingFromMouseButton(1)).toBe('Mouse1')
    expect(bindingFromMouseButton(3)).toBe('Mouse3')
    expect(bindingFromMouseButton(4)).toBe('Mouse4')
    expect(bindingFromMouseButton(0)).toBeNull()
    expect(bindingFromMouseButton(2)).toBeNull()
    expect(bindingFromMouseButton(-1)).toBeNull()
    expect(bindingFromMouseButton(1.5)).toBeNull()
  })

  it('reconhece atalho de mouse e o número do botão', () => {
    expect(isMouseBinding('Mouse3')).toBe(true)
    expect(mouseButtonOf('Mouse3')).toBe(3)
    expect(isMouseBinding('Ctrl+K')).toBe(false)
    expect(mouseButtonOf('Mouse2')).toBeNull()
    expect(mouseButtonOf('Mouse0')).toBeNull()
  })

  it('botão do hook global → botão do DOM', () => {
    expect(mouseButtonFromHook(1)).toBeNull()
    expect(mouseButtonFromHook(2)).toBeNull()
    expect(mouseButtonFromHook(3)).toBe(1)
    expect(mouseButtonFromHook(4)).toBe(3)
    expect(mouseButtonFromHook(5)).toBe(4)
    expect(mouseButtonFromHook(6)).toBe(5)
    expect(mouseButtonFromHook(Number.NaN)).toBeNull()
  })
})

describe('isValidBinding', () => {
  it('aceita o que os gravadores geram', () => {
    for (const ok of [
      'Ctrl+K',
      'Ctrl+Alt+Shift+Down',
      'F12',
      'Alt+Up',
      'Shift+Tab',
      'Mouse1',
      'Mouse4',
      'Ctrl+/',
      'K',
      'Shift+K',
      'Delete',
      'PageDown',
      'num1',
      'Pause'
    ]) {
      expect(isValidBinding(ok)).toBe(true)
    }
  })

  it('recusa lixo, modificadores fora de ordem e regras quebradas', () => {
    for (const bad of [
      '',
      'Shift+Ctrl+K',
      'Ctrl+Ctrl+K',
      'Ctrl+',
      'Ctrl+Escape',
      'Mouse0',
      'Mouse2',
      'F25',
      'ctrl+k',
      'Escape'
    ]) {
      expect(isValidBinding(bad)).toBe(false)
    }
    expect(isValidBinding(42)).toBe(false)
    expect(isValidBinding(null)).toBe(false)
  })
})

describe('bindingLabels', () => {
  it('Windows: nomes; macOS: símbolos; setas viram setas', () => {
    expect(bindingLabels('Ctrl+Alt+Shift+Down', false)).toEqual(['Ctrl', 'Alt', 'Shift', '↓'])
    expect(bindingLabels('Ctrl+Alt+Shift+Down', true)).toEqual(['⌘', '⌥', '⇧', '↓'])
    expect(bindingLabels('Alt+Up', false)).toEqual(['Alt', '↑'])
    expect(bindingLabels('PageDown', false)).toEqual(['Page Down'])
  })

  it('botões do mouse têm nome em português', () => {
    expect(bindingLabels('Mouse1', false)).toEqual(['Botão do meio'])
    expect(bindingLabels('Mouse3', false)).toEqual(['Botão lateral 1'])
    expect(bindingLabels('Mouse4', false)).toEqual(['Botão lateral 2'])
    expect(bindingLabels('Mouse5', false)).toEqual(['Botão 6'])
  })
})

describe('toElectronAccelerator', () => {
  it('Ctrl vira CommandOrControl; o resto fica igual', () => {
    expect(toElectronAccelerator('Ctrl+Shift+M')).toBe('CommandOrControl+Shift+M')
    expect(toElectronAccelerator('F9')).toBe('F9')
    expect(toElectronAccelerator('Alt+Up')).toBe('Alt+Up')
  })

  it('mouse e tecla que o accelerator não representa: null', () => {
    expect(toElectronAccelerator('Mouse3')).toBeNull()
    expect(toElectronAccelerator('Pause')).toBeNull()
  })
})
