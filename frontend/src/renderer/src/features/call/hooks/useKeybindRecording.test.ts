import { describe, expect, it, vi } from 'vitest'

vi.mock('../store/callStore', () => ({ useCallStore: vi.fn() }))
vi.mock('../store/soundboardStore', () => ({ useSoundboardStore: vi.fn() }))
vi.mock('../store/soundFavoritesStore', () => ({ useSoundFavoritesStore: vi.fn() }))
const toast = vi.hoisted(() => ({ info: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))

import { keybindAction, keybindKeyHandler } from './useKeybindRecording'

const key = (k: string, extra: Partial<KeyboardEvent> = {}): KeyboardEvent =>
  ({
    key: k,
    code: /^[a-z]$/.test(k) ? `Key${k.toUpperCase()}` : /^\d$/.test(k) ? `Digit${k}` : k,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...extra
  }) as KeyboardEvent

describe('gravar o atalho de um som', () => {
  it('Esc cancela; só modificador espera a tecla', () => {
    expect(keybindAction(key('Escape'))).toEqual({ kind: 'cancel' })
    expect(keybindAction(key('Alt', { code: 'AltLeft', altKey: true }))).toEqual({ kind: 'pending' })
  })

  it('qualquer tecla vira o atalho, inclusive Backspace, Delete e letra solta', () => {
    expect(keybindAction(key('F3'))).toEqual({ kind: 'set', shortcut: 'F3' })
    expect(keybindAction(key('1', { altKey: true }))).toEqual({ kind: 'set', shortcut: 'Alt+1' })
    expect(keybindAction(key('a'))).toEqual({ kind: 'set', shortcut: 'A' })
    expect(keybindAction(key('Backspace'))).toEqual({ kind: 'set', shortcut: 'Backspace' })
    expect(keybindAction(key('Delete'))).toEqual({ kind: 'set', shortcut: 'Delete' })
  })

  it('tecla segurada (repetição): espera', () => {
    expect(keybindAction(key('a', { repeat: true }))).toEqual({ kind: 'pending' })
  })

  it('tecla morta não vira atalho', () => {
    expect(keybindAction(key('Dead', { code: 'BracketLeft' }))).toEqual({ kind: 'invalid' })
  })
})

describe('tecla durante a gravação', () => {
  const press = (k: string, extra: Partial<KeyboardEvent> = {}) => {
    const setKeybind = vi.fn()
    const stop = vi.fn()
    const e = { ...key(k, extra), preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as KeyboardEvent
    keybindKeyHandler('snd', setKeybind, stop)(e)
    return { setKeybind, stop, e }
  }

  it('grava o atalho e encerra, sem a tecla chegar ao resto do app', () => {
    const { setKeybind, stop, e } = press('F5')
    expect(setKeybind).toHaveBeenCalledWith('snd', 'F5')
    expect(stop).toHaveBeenCalled()
    expect(e.preventDefault).toHaveBeenCalled()
    expect(e.stopPropagation).toHaveBeenCalled()
  })

  it('Backspace vira atalho; Esc só encerra', () => {
    expect(press('Backspace').setKeybind).toHaveBeenCalledWith('snd', 'Backspace')
    const esc = press('Escape')
    expect(esc.setKeybind).not.toHaveBeenCalled()
    expect(esc.stop).toHaveBeenCalled()
  })

  it('só modificador: continua gravando, sem aviso', () => {
    toast.info.mockClear()
    const { setKeybind, stop } = press('Shift', { code: 'ShiftLeft', shiftKey: true })
    expect(toast.info).not.toHaveBeenCalled()
    expect(setKeybind).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
  })

  it('tecla sem atalho avisa e continua gravando', () => {
    const { setKeybind, stop } = press('Dead', { code: 'BracketLeft' })
    expect(toast.info).toHaveBeenCalledWith('Essa tecla não pode ser usada em atalho.')
    expect(setKeybind).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
  })
})
