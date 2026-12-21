import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mentionKeyDown } from './mentionKeys'

const menu = { listId: 'l', count: 2, highlight: 0, step: vi.fn(), pickHighlighted: vi.fn(), close: vi.fn() }
const press = (key: string, over: object = {}, composing = false): boolean => {
  const preventDefault = vi.fn()
  mentionKeyDown(
    { key, altKey: false, ctrlKey: false, metaKey: false, nativeEvent: { isComposing: composing }, preventDefault },
    { ...menu, ...over }
  )
  return preventDefault.mock.calls.length > 0
}

beforeEach(() => vi.clearAllMocks())

describe('mentionKeyDown', () => {
  it('com a lista aberta: setas andam, Enter e Tab escolhem', () => {
    press('ArrowDown')
    press('ArrowUp')
    expect(menu.step.mock.calls).toEqual([[1], [-1]])
    expect(press('Enter')).toBe(true)
    expect(menu.pickHighlighted).toHaveBeenCalledTimes(1)
  })

  it('Esc fecha só a lista: a tecla não chega ao modal', () => {
    expect(press('Escape')).toBe(true)
    expect(menu.close).toHaveBeenCalled()
  })

  it('lista fechada, ou acento em composição: a tecla é do campo', () => {
    expect(press('Enter', { count: 0 })).toBe(false)
    expect(press('Enter', {}, true)).toBe(false)
    expect(press('a')).toBe(false)
  })
})
