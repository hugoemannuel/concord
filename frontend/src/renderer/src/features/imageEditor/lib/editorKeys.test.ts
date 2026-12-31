import { describe, expect, it } from 'vitest'
import { FULL_BOX } from './cropBox'
import { arrowDelta, editorKey, itemKey, type ItemAction } from './editorKeys'
import type { PlacedLayer, TextLayer } from './layers'

const key = (k: string, over = {}): { key: string; ctrlKey: boolean; metaKey: boolean } => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  ...over
})

describe('editorKey', () => {
  it('Ctrl+Z (ou Cmd+Z) desfaz; num campo de texto a tecla é do campo', () => {
    expect(editorKey(key('z', { ctrlKey: true }), 'button')).toBe('undo')
    expect(editorKey(key('Z', { metaKey: true }), 'none')).toBe('undo')
    expect(editorKey(key('z'), 'none')).toBeNull()
    expect(editorKey(key('z', { ctrlKey: true }), 'text')).toBeNull()
  })

  it('Enter confirma, menos em cima de um botão ou campo', () => {
    expect(editorKey(key('Enter'), 'none')).toBe('confirm')
    expect(editorKey(key('Enter'), 'button')).toBeNull()
    expect(editorKey(key('Enter'), 'text')).toBeNull()
  })
})

describe('arrowDelta', () => {
  it('anda 1%, ou 5% com Shift; outra tecla não é seta', () => {
    expect(arrowDelta({ key: 'ArrowLeft', shiftKey: false })).toEqual({ x: -0.01, y: 0 })
    expect(arrowDelta({ key: 'ArrowDown', shiftKey: true })).toEqual({ x: 0, y: 0.05 })
    expect(arrowDelta({ key: 'a', shiftKey: false })).toBeNull()
  })
})

describe('itemKey', () => {
  const item: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#fff', filled: false, x: 0.5, y: 0.5, size: 0.1, angle: 0 }
  const act = (k: string, over = {}): ItemAction | null =>
    itemKey({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, ...over }, item, FULL_BOX)
  const press = (k: string): PlacedLayer => (act(k) as { item: PlacedLayer }).item

  it('setas movem, + e - mudam o tamanho, R gira', () => {
    expect(press('ArrowRight').x).toBeCloseTo(0.51)
    expect(press('+').size).toBeCloseTo(0.11)
    expect(press('-').size).toBeCloseTo(0.0909)
    expect(press('r').angle).toBeCloseTo(Math.PI / 12)
    expect(press('R').angle).toBeCloseTo(-Math.PI / 12)
  })

  it('outra tecla, ou com Ctrl, não é da peça', () => {
    expect(act('x')).toBeNull()
    expect(act('r', { ctrlKey: true })).toBeNull()
  })

  it('Enter abre e Delete ou Backspace apagam', () => {
    expect(act('Enter')).toEqual({ kind: 'open' })
    expect(act('Delete')).toEqual({ kind: 'remove' })
    expect(act('Backspace')).toEqual({ kind: 'remove' })
  })
})
