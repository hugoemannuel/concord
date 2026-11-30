import { describe, expect, it } from 'vitest'
import { hookKeycodes } from './hookKeys'
import { createHookMatcher, type HookKeyEvent } from './hookMatcher'

// Keycodes do libuiohook (uiohook-napi/libuiohook/include/uiohook.h).
const VC = {
  DELETE: 0x0e53,
  PAGE_DOWN: 0x0e51,
  M: 0x0032,
  TAB: 0x000f,
  ONE: 0x0002,
  KP_1: 0x004f,
  KP_END: 0xee4f,
  ENTER: 0x001c,
  KP_ENTER: 0x0e1c,
  SEMICOLON: 0x0027,
  PAUSE: 0x0e45
}

const key = (keycode: number, mods: Partial<Omit<HookKeyEvent, 'keycode'>> = {}): HookKeyEvent => ({
  keycode,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

describe('hookKeycodes', () => {
  it('teclas do atalho → keycodes do hook (numpad com e sem Num Lock)', () => {
    expect(hookKeycodes('Delete')).toEqual([VC.DELETE])
    expect(hookKeycodes('num1')).toEqual([VC.KP_1, VC.KP_END])
    expect(hookKeycodes('Enter')).toEqual([VC.ENTER, VC.KP_ENTER])
    expect(hookKeycodes('Ç')).toEqual([VC.SEMICOLON])
    expect(hookKeycodes('Pause')).toEqual([VC.PAUSE])
    expect(hookKeycodes('!')).toEqual([VC.ONE])
  })

  it('tecla que o hook não conhece: lista vazia', () => {
    expect(hookKeycodes('Ñ')).toEqual([])
  })

  it('pontuação que muda de lugar entre US e ABNT2 fica de fora (dispararia na tecla errada)', () => {
    for (const char of ['/', '?', ';', ':', '[', ']', "'", '`', '~', '\\'])
      expect(hookKeycodes(char)).toEqual([])
    // A que fica no mesmo lugar nos dois continua.
    expect(hookKeycodes('-')).toEqual([0x0c])
    expect(hookKeycodes(',')).toEqual([0x33])
    expect(hookKeycodes('Plus')).toEqual([0x0d])
  })

  it('num5 sem Num Lock chega como VC_CLEAR', () => {
    expect(hookKeycodes('num5')).toContain(0xe04c)
  })
})

describe('createHookMatcher', () => {
  it('dispara a ação da tecla, com os modificadores exatos', () => {
    const m = createHookMatcher([{ id: 'toggleMute', binding: 'Delete' }], false)
    expect(m.keydown(key(VC.DELETE))).toBe('toggleMute')
    m.keyup(key(VC.DELETE))
    expect(m.keydown(key(VC.DELETE, { ctrlKey: true }))).toBeNull()
    m.keyup(key(VC.DELETE))
    expect(m.keydown(key(VC.DELETE, { shiftKey: true }))).toBeNull()
  })

  it('não dispara na auto-repetição (tecla segurada); de novo depois de soltar', () => {
    const m = createHookMatcher([{ id: 'toggleMute', binding: 'PageDown' }], false)
    expect(m.keydown(key(VC.PAGE_DOWN))).toBe('toggleMute')
    expect(m.keydown(key(VC.PAGE_DOWN))).toBeNull()
    expect(m.keydown(key(VC.PAGE_DOWN))).toBeNull()
    m.keyup(key(VC.PAGE_DOWN))
    expect(m.keydown(key(VC.PAGE_DOWN))).toBe('toggleMute')
  })

  it('reset esquece as teclas seguradas (hook reiniciado)', () => {
    const m = createHookMatcher([{ id: 'toggleMute', binding: 'M' }], false)
    expect(m.keydown(key(VC.M))).toBe('toggleMute')
    m.reset()
    expect(m.keydown(key(VC.M))).toBe('toggleMute')
  })

  it('Shift+tecla e duas ações na mesma tecla com modificadores diferentes', () => {
    const m = createHookMatcher(
      [
        { id: 'toggleMute', binding: 'Tab' },
        { id: 'toggleDeafen', binding: 'Shift+Tab' }
      ],
      false
    )
    expect(m.keydown(key(VC.TAB, { shiftKey: true }))).toBe('toggleDeafen')
    m.keyup(key(VC.TAB))
    expect(m.keydown(key(VC.TAB))).toBe('toggleMute')
  })

  it('Ctrl é Cmd no Mac; Super é Win/Cmd', () => {
    const mac = createHookMatcher([{ id: 'toggleMute', binding: 'Ctrl+Pause' }], true)
    expect(mac.keydown(key(VC.PAUSE, { metaKey: true }))).toBe('toggleMute')
    const win = createHookMatcher([{ id: 'toggleMute', binding: 'Super+Pause' }], false)
    expect(win.keydown(key(VC.PAUSE, { metaKey: true }))).toBe('toggleMute')
  })

  it('teclado numérico com e sem Num Lock', () => {
    const m = createHookMatcher([{ id: 'toggleMute', binding: 'num1' }], false)
    expect(m.keydown(key(VC.KP_END))).toBe('toggleMute')
    m.keyup(key(VC.KP_END))
    expect(m.keydown(key(VC.KP_1))).toBe('toggleMute')
    expect(m.keydown(key(VC.ONE))).toBeNull()
  })

  it('diz o que vale no hook e o que ele não consegue (tecla sem keycode ou atalho inválido)', () => {
    const m = createHookMatcher(
      [
        { id: 'toggleMute', binding: 'Delete' },
        { id: 'toggleDeafen', binding: 'Ñ' },
        { id: 'outra', binding: 'lixo' }
      ],
      false
    )
    expect(m.ids).toEqual(['toggleMute'])
    expect(m.unsupported).toEqual(['toggleDeafen', 'outra'])
  })
})
