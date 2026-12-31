import { describe, expect, it } from 'vitest'
import { arrowDelta, editorKey } from './editorKeys'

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
