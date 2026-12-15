import { describe, expect, it, vi } from 'vitest'
import { isWritingField, keepNativeFieldMenu } from './nativeFieldMenu'

const el = (tagName: string, extra: { type?: string; isContentEditable?: boolean } = {}): EventTarget =>
  ({ tagName, ...extra }) as unknown as EventTarget

describe('isWritingField', () => {
  it('área de texto, input de texto e contentEditable são de escrever', () => {
    expect(isWritingField(el('TEXTAREA'))).toBe(true)
    for (const type of ['text', 'search', 'email', 'url', 'password', 'number', 'tel']) {
      expect(isWritingField(el('INPUT', { type }))).toBe(true)
    }
    expect(isWritingField(el('SPAN', { isContentEditable: true }))).toBe(true)
  })

  it('botão, caixa de marcar, controle deslizante e o resto não', () => {
    for (const type of ['button', 'checkbox', 'radio', 'range', 'file', 'color', 'submit']) {
      expect(isWritingField(el('INPUT', { type }))).toBe(false)
    }
    expect(isWritingField(el('DIV'))).toBe(false)
    expect(isWritingField(null)).toBe(false)
  })
})

describe('keepNativeFieldMenu', () => {
  function fire(target: EventTarget): ReturnType<typeof vi.fn> {
    const stopPropagation = vi.fn()
    const addEventListener = vi.fn()
    keepNativeFieldMenu({ addEventListener })
    const [name, listener, capture] = addEventListener.mock.calls[0]
    expect([name, capture]).toEqual(['contextmenu', true])
    listener({ target, stopPropagation })
    return stopPropagation
  }

  it('em campo de texto o app não vê o evento: sobra o menu nativo, com o corretor', () => {
    expect(fire(el('TEXTAREA'))).toHaveBeenCalled()
  })

  it('fora de campo o menu do app continua', () => {
    expect(fire(el('DIV'))).not.toHaveBeenCalled()
  })
})
