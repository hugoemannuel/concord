import { describe, expect, it } from 'vitest'
import {
  captureHotkey,
  hotkeyCandidates,
  hotkeyFromKeyEvent,
  type KeyEventLike
} from './captureHotkey'

const ev = (
  code: string,
  key: string,
  mods: Partial<Omit<KeyEventLike, 'code' | 'key'>> & { altGraph?: boolean } = {}
): KeyEventLike => {
  const { altGraph = false, ...rest } = mods
  return {
    code,
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    getModifierState: (k) => k === 'AltGraph' && altGraph,
    ...rest
  }
}
const ok = (binding: string): { kind: 'ok'; binding: string } => ({ kind: 'ok', binding })

describe('captureHotkey: qualquer tecla', () => {
  it('Delete, Page Up, Page Down e letra valem sozinhas', () => {
    expect(captureHotkey(ev('Delete', 'Delete'), false)).toEqual(ok('Delete'))
    expect(captureHotkey(ev('PageUp', 'PageUp'), false)).toEqual(ok('PageUp'))
    expect(captureHotkey(ev('PageDown', 'PageDown'), false)).toEqual(ok('PageDown'))
    expect(captureHotkey(ev('KeyM', 'm'), false)).toEqual(ok('M'))
    expect(captureHotkey(ev('Space', ' '), false)).toEqual(ok('Space'))
  })

  it('modificadores sempre na mesma ordem; Win é Super fora do Mac', () => {
    expect(
      captureHotkey(ev('ArrowDown', 'ArrowDown', { shiftKey: true, altKey: true, ctrlKey: true }), false)
    ).toEqual(ok('Ctrl+Alt+Shift+Down'))
    expect(captureHotkey(ev('KeyK', 'k', { metaKey: true }), false)).toEqual(ok('Super+K'))
  })

  it('no Mac, Cmd conta como Ctrl', () => {
    expect(captureHotkey(ev('KeyK', 'k', { metaKey: true }), true)).toEqual(ok('Ctrl+K'))
  })

  it('Shift+número grava o número (não o símbolo)', () => {
    expect(captureHotkey(ev('Digit1', '!', { shiftKey: true }), false)).toEqual(ok('Shift+1'))
    // ABNT2: Shift+6 é o trema (tecla morta).
    expect(captureHotkey(ev('Digit6', 'Dead', { shiftKey: true }), false)).toEqual(ok('Shift+6'))
  })

  it('teclado numérico é diferente da fileira de números', () => {
    expect(captureHotkey(ev('Numpad1', '1'), false)).toEqual(ok('num1'))
    expect(captureHotkey(ev('Numpad1', 'End'), false)).toEqual(ok('num1'))
    expect(captureHotkey(ev('NumpadAdd', '+'), false)).toEqual(ok('numadd'))
    expect(captureHotkey(ev('Digit1', '1'), false)).toEqual(ok('1'))
  })

  it('teclas sem texto também: travas, Print Screen, Pause, mídia e F24', () => {
    expect(captureHotkey(ev('CapsLock', 'CapsLock'), false)).toEqual(ok('Capslock'))
    expect(captureHotkey(ev('PrintScreen', 'PrintScreen'), false)).toEqual(ok('PrintScreen'))
    expect(captureHotkey(ev('Pause', 'Pause'), false)).toEqual(ok('Pause'))
    expect(captureHotkey(ev('AudioVolumeMute', 'AudioVolumeMute'), false)).toEqual(ok('VolumeMute'))
    expect(captureHotkey(ev('F24', 'F24'), false)).toEqual(ok('F24'))
  })
})

describe('captureHotkey: layout (key × code)', () => {
  it('Ctrl+/ e Ctrl+, pelo caractere, no US e no ABNT2', () => {
    expect(captureHotkey(ev('Slash', '/', { ctrlKey: true }), false)).toEqual(ok('Ctrl+/'))
    expect(captureHotkey(ev('IntlRo', '/', { ctrlKey: true }), false)).toEqual(ok('Ctrl+/'))
    expect(captureHotkey(ev('Comma', ',', { ctrlKey: true }), false)).toEqual(ok('Ctrl+,'))
  })

  it('ABNT2: ç vira Ç; tecla morta de acento não vira atalho', () => {
    expect(captureHotkey(ev('Semicolon', 'ç'), false)).toEqual(ok('Ç'))
    expect(captureHotkey(ev('BracketLeft', 'Dead'), false)).toEqual({ kind: 'invalid', reason: 'key' })
  })

  it('AltGr que escreve um caractere: vale o caractere, sem Ctrl+Alt', () => {
    expect(
      captureHotkey(ev('KeyQ', '/', { ctrlKey: true, altKey: true, altGraph: true }), false)
    ).toEqual(ok('/'))
  })

  it('AltGr que não escreve nada diferente: Ctrl+Alt, como no Windows (também no Linux)', () => {
    expect(
      captureHotkey(ev('KeyE', '°', { ctrlKey: true, altKey: true, altGraph: true }), false)
    ).toEqual(ok('Ctrl+Alt+E'))
    expect(captureHotkey(ev('KeyM', 'm', { altGraph: true }), false)).toEqual(ok('Ctrl+Alt+M'))
    expect(captureHotkey(ev('ArrowUp', 'ArrowUp', { altGraph: true }), false)).toEqual(
      ok('Ctrl+Alt+Up')
    )
  })

  it('no Mac o AltGraph é ignorado (Option é Alt)', () => {
    expect(captureHotkey(ev('KeyK', '˚', { altKey: true, altGraph: true }), true)).toEqual(
      ok('Alt+K')
    )
  })

  it('Ctrl+Alt de verdade continua Ctrl+Alt', () => {
    expect(captureHotkey(ev('KeyQ', 'q', { ctrlKey: true, altKey: true }), false)).toEqual(
      ok('Ctrl+Alt+Q')
    )
  })

  it('Option no Mac muda o caractere: letra pela posição, pontuação pela tecla americana', () => {
    expect(captureHotkey(ev('KeyK', '˚', { altKey: true }), true)).toEqual(ok('Alt+K'))
    expect(captureHotkey(ev('Slash', '÷', { altKey: true }), true)).toEqual(ok('Alt+/'))
  })

  it('Shift com pontuação grava o caractere com Shift', () => {
    expect(captureHotkey(ev('Slash', '?', { shiftKey: true }), false)).toEqual(ok('Shift+?'))
    expect(captureHotkey(ev('Equal', '+', { shiftKey: true }), false)).toEqual(ok('Shift+Plus'))
  })
})

describe('captureHotkey: reservados', () => {
  it('Esc sozinho cancela; com modificador é inválido', () => {
    expect(captureHotkey(ev('Escape', 'Escape'), false)).toEqual({ kind: 'cancel' })
    expect(captureHotkey(ev('Escape', 'Escape', { shiftKey: true }), false)).toEqual({
      kind: 'invalid',
      reason: 'escape'
    })
  })

  it('só modificador: ainda esperando a tecla', () => {
    for (const [code, key] of [
      ['ShiftLeft', 'Shift'],
      ['ControlRight', 'Control'],
      ['AltLeft', 'Alt'],
      ['MetaLeft', 'Meta'],
      ['AltRight', 'AltGraph']
    ])
      expect(captureHotkey(ev(code, key), false)).toEqual({ kind: 'pending' })
  })

  it('tecla desconhecida: inválido', () => {
    expect(captureHotkey(ev('', 'Unidentified'), false)).toEqual({ kind: 'invalid', reason: 'key' })
  })
})

describe('hotkeyFromKeyEvent', () => {
  it('só o atalho, ou null', () => {
    expect(hotkeyFromKeyEvent(ev('Delete', 'Delete'), false)).toBe('Delete')
    expect(hotkeyFromKeyEvent(ev('Escape', 'Escape'), false)).toBeNull()
    expect(hotkeyFromKeyEvent(ev('ShiftLeft', 'Shift', { shiftKey: true }), false)).toBeNull()
  })

  it('sem getModifierState (evento simplificado) também funciona', () => {
    const e = ev('KeyK', 'k', { ctrlKey: true })
    delete e.getModifierState
    expect(hotkeyFromKeyEvent(e, false)).toBe('Ctrl+K')
  })
})

// O Chrome e o Edge avisam o preenchimento automático com um `Event` simples de
// tipo "keydown": sem key, code nem modificadores.
describe('keydown do preenchimento automático (sem tecla)', () => {
  const autofill = (): KeyEventLike => new Event('keydown') as unknown as KeyEventLike

  it.each([false, true])('não é atalho nem quebra (Mac: %s)', (isMac) => {
    expect(hotkeyCandidates(autofill(), isMac)).toEqual([])
    expect(hotkeyFromKeyEvent(autofill(), isMac)).toBeNull()
  })

  it('gravando um atalho, continua esperando a tecla', () => {
    expect(captureHotkey(autofill(), false)).toEqual({ kind: 'pending' })
  })
})

describe('hotkeyCandidates (para comparar com os salvos)', () => {
  it('tecla comum: só o atalho dela', () => {
    expect(hotkeyCandidates(ev('Delete', 'Delete'), false)).toEqual(['Delete'])
    expect(hotkeyCandidates(ev('Escape', 'Escape'), false)).toEqual([])
  })

  it('numérico: primeiro o dele, depois o caractere (o significado antigo)', () => {
    expect(hotkeyCandidates(ev('NumpadDivide', '/', { ctrlKey: true }), false)).toEqual([
      'Ctrl+numdiv',
      'Ctrl+/'
    ])
    expect(hotkeyCandidates(ev('Numpad1', '1', { ctrlKey: true }), false)).toEqual([
      'Ctrl+num1',
      'Ctrl+1'
    ])
    expect(hotkeyCandidates(ev('NumpadAdd', '+', { ctrlKey: true }), false)).toEqual([
      'Ctrl+numadd',
      'Ctrl+Plus'
    ])
    expect(hotkeyCandidates(ev('NumpadDecimal', ','), false)).toEqual(['numdec', ','])
  })

  it('numérico sem Num Lock (navega): só o dele', () => {
    expect(hotkeyCandidates(ev('Numpad1', 'End'), false)).toEqual(['num1'])
  })
})
