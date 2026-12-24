import { describe, expect, it } from 'vitest'
import { selectKeyAction } from './selectKeys'

describe('selectKeyAction', () => {
  it('setas, Home e End andam; Enter e espaço escolhem; Esc fecha', () => {
    expect(selectKeyAction('ArrowDown', 0, 3)).toBe(1)
    expect(selectKeyAction('ArrowUp', 0, 3)).toBe(2)
    expect(selectKeyAction('End', 0, 3)).toBe(2)
    expect(selectKeyAction('Enter', 1, 3)).toBe('pick')
    expect(selectKeyAction(' ', 1, 3)).toBe('pick')
    expect(selectKeyAction('Escape', 1, 3)).toBe('close')
    expect(selectKeyAction('Tab', 1, 3)).toBeNull()
    expect(selectKeyAction('a', 1, 3)).toBeNull()
  })
})
