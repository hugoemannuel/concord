import { describe, expect, it, vi } from 'vitest'

class FakeElement {
  constructor(
    public tagName = 'DIV',
    public isContentEditable = false
  ) {}
}
vi.stubGlobal('HTMLElement', FakeElement)

import { isEditableElement } from './editableTarget'

const el = (tag: string, editable = false): EventTarget =>
  new FakeElement(tag, editable) as unknown as EventTarget

describe('isEditableElement', () => {
  it('input, textarea, select e contentEditable são campos', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) expect(isEditableElement(el(tag))).toBe(true)
    expect(isEditableElement(el('DIV', true))).toBe(true)
  })

  it('o resto (e alvo nenhum) não é', () => {
    expect(isEditableElement(el('BUTTON'))).toBe(false)
    expect(isEditableElement(null)).toBe(false)
  })
})
