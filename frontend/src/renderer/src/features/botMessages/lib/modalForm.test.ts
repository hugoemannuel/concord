import { describe, expect, it } from 'vitest'
import { modalErrors, modalMaxLength } from './modalForm'

describe('modal de bot', () => {
  it('só o obrigatório em branco tem erro', () => {
    const fields = [
      { id: 'a', label: 'A', required: true },
      { id: 'b', label: 'B' },
      { id: 'c', label: 'C', required: true }
    ]
    expect(modalErrors(fields, { a: '  ', c: 'x' })).toEqual({ a: 'Preencha este campo.' })
  })
  it('tamanho: o do bot, até 4.000', () => {
    expect(modalMaxLength({ id: 'a', label: 'A', max_length: 50 })).toBe(50)
    expect(modalMaxLength({ id: 'a', label: 'A', max_length: 99_999 })).toBe(4000)
    expect(modalMaxLength({ id: 'a', label: 'A' })).toBe(4000)
  })
})
