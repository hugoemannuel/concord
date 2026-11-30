import { describe, expect, it } from 'vitest'
import {
  overlayEditHint,
  acceleratorFromKey,
  normalizeOverlayShortcut,
  OVERLAY_SHORTCUT_DEFAULT,
  parseAccelerator,
  type ShortcutKey
} from './overlayShortcut'

const key = (code: string, mods: Partial<ShortcutKey> = {}): ShortcutKey => ({
  code,
  key: code.replace(/^Key/, '').replace(/^Digit/, ''),
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

describe('parseAccelerator', () => {
  it('padrão é Shift+Tab', () => {
    expect(OVERLAY_SHORTCUT_DEFAULT).toBe('Shift+Tab')
    expect(parseAccelerator('Shift+Tab')).toEqual({ ok: true, accelerator: 'Shift+Tab' })
  })

  it('aceita a sintaxe do Electron e deixa canônico (ordem e nomes)', () => {
    expect(parseAccelerator('shift+ctrl+o')).toEqual({ ok: true, accelerator: 'Ctrl+Shift+O' })
    expect(parseAccelerator('Control+Alt+F12')).toEqual({ ok: true, accelerator: 'Ctrl+Alt+F12' })
    expect(parseAccelerator('CmdOrCtrl+Shift+Up')).toEqual({
      ok: true,
      accelerator: 'Ctrl+Shift+Up'
    })
    expect(parseAccelerator('Alt+num5')).toEqual({ ok: true, accelerator: 'Alt+num5' })
    expect(parseAccelerator('Super+Alt+Return')).toEqual({
      ok: true,
      accelerator: 'Alt+Super+Enter'
    })
  })

  it('qualquer tecla vale sozinha', () => {
    for (const raw of ['Tab', 'O', 'F12', 'Space', 'Delete', 'PageUp', 'num5'])
      expect(parseAccelerator(raw)).toEqual({ ok: true, accelerator: raw })
  })

  it('Esc não vale (é a saída do modo de edição)', () => {
    expect(parseAccelerator('Escape')).toMatchObject({ ok: false })
    expect(parseAccelerator('Esc')).toMatchObject({ ok: false })
    expect(parseAccelerator('Shift+Escape')).toMatchObject({ ok: false })
  })

  it('Shift com qualquer tecla vale', () => {
    for (const raw of ['Shift+A', 'Shift+1', 'Shift+Space', 'Shift+/', 'Shift+Enter', 'Shift+F5'])
      expect(parseAccelerator(raw)).toEqual({ ok: true, accelerator: raw })
  })

  it('só tecla que o globalShortcut representa (o overlay usa ele)', () => {
    for (const raw of ['Pause', 'ContextMenu', 'Ç', 'Ctrl+Ç'])
      expect(parseAccelerator(raw)).toMatchObject({ ok: false })
  })

  it('só modificadores, tecla desconhecida, vazio ou lixo não vale', () => {
    for (const raw of ['Shift', 'Ctrl+Alt', 'Ctrl+Ç', 'Ctrl+', '', '+', 'Ctrl+Ctrl+A+B', 'AltGr+A'])
      expect(parseAccelerator(raw)).toMatchObject({ ok: false })
    expect(parseAccelerator(42 as unknown as string)).toMatchObject({ ok: false })
  })

  it('erro vem com uma mensagem para mostrar', () => {
    expect(parseAccelerator('Pause')).toEqual({
      ok: false,
      message: 'Essa tecla não pode ser usada em atalho.'
    })
    expect(parseAccelerator('Shift+Esc')).toEqual({
      ok: false,
      message: 'Esc é reservado para sair do modo de edição.'
    })
  })
})

describe('normalizeOverlayShortcut', () => {
  it('válido fica (canônico); inválido ou ausente volta ao padrão', () => {
    expect(normalizeOverlayShortcut('ctrl+shift+o')).toBe('Ctrl+Shift+O')
    expect(normalizeOverlayShortcut('Tab')).toBe('Tab')
    expect(normalizeOverlayShortcut('Escape')).toBe(OVERLAY_SHORTCUT_DEFAULT)
    expect(normalizeOverlayShortcut(undefined)).toBe(OVERLAY_SHORTCUT_DEFAULT)
    expect(normalizeOverlayShortcut(null)).toBe(OVERLAY_SHORTCUT_DEFAULT)
  })
})

describe('acceleratorFromKey', () => {
  it('combinação válida vira atalho do Electron', () => {
    expect(acceleratorFromKey(key('Tab', { shiftKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Shift+Tab'
    })
    expect(acceleratorFromKey(key('KeyO', { ctrlKey: true, shiftKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+Shift+O'
    })
    expect(acceleratorFromKey(key('F12', { altKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Alt+F12'
    })
    expect(acceleratorFromKey(key('ArrowUp', { ctrlKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+Up'
    })
    expect(acceleratorFromKey(key('Digit3', { ctrlKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Ctrl+3'
    })
    expect(acceleratorFromKey(key('Numpad7', { altKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Alt+num7'
    })
  })

  it('Esc sozinho cancela a gravação', () => {
    expect(acceleratorFromKey(key('Escape'))).toEqual({ kind: 'cancel' })
  })

  it('só modificador apertado: ainda esperando a tecla', () => {
    expect(acceleratorFromKey(key('ShiftLeft', { shiftKey: true }))).toEqual({ kind: 'pending' })
    expect(acceleratorFromKey(key('ControlRight', { ctrlKey: true }))).toEqual({
      kind: 'pending'
    })
    expect(acceleratorFromKey(key('AltLeft', { altKey: true }))).toEqual({ kind: 'pending' })
    expect(acceleratorFromKey(key('MetaLeft', { metaKey: true }))).toEqual({ kind: 'pending' })
  })

  it('tecla sozinha e Shift+letra viram atalho', () => {
    expect(acceleratorFromKey(key('KeyO'))).toEqual({ kind: 'ok', accelerator: 'O' })
    expect(acceleratorFromKey(key('Delete'))).toEqual({ kind: 'ok', accelerator: 'Delete' })
    expect(acceleratorFromKey(key('KeyA', { shiftKey: true }))).toEqual({
      kind: 'ok',
      accelerator: 'Shift+A'
    })
  })

  it('Esc com modificador, tecla estranha ou sem accelerator: inválido, com mensagem', () => {
    expect(acceleratorFromKey(key('Escape', { shiftKey: true }))).toEqual({
      kind: 'invalid',
      message: 'Esc é reservado para sair do modo de edição.'
    })
    expect(
      acceleratorFromKey({ ...key('IntlBackslash', { ctrlKey: true }), key: 'Unidentified' })
    ).toMatchObject({ kind: 'invalid' })
    expect(acceleratorFromKey(key('Pause'))).toEqual({
      kind: 'invalid',
      message: 'Essa tecla não pode ser usada em atalho.'
    })
  })
})

describe('overlayEditHint', () => {
  it('diz como mover, redimensionar e sair com o atalho configurado', () => {
    expect(overlayEditHint('Ctrl+Shift+O')).toBe(
      'Arraste para mover · canto para redimensionar · Ctrl+Shift+O ou Esc para sair'
    )
  })

  it('o atalho aparece com o nome legível da tecla', () => {
    expect(overlayEditHint('PageDown')).toBe(
      'Arraste para mover · canto para redimensionar · Page Down ou Esc para sair'
    )
  })
})
