import { describe, expect, it } from 'vitest'
import {
  formErrors,
  formValues,
  inputMode,
  nextField,
  optionHint,
  pickerItems,
  pickerKind,
  type FormDraft,
  type PickItem
} from './commandForm'
import type { CommandOption } from './types'

const opt = (over: Partial<CommandOption> & { name: string }): CommandOption => ({
  description: '',
  type: 'string',
  ...over
})
const errorOf = (o: CommandOption, text: string, value?: PickItem['value'] | boolean): string | undefined =>
  formErrors([o], { [o.name]: { text, value } })[o.name]

describe('formErrors', () => {
  it('obrigatória vazia e opcional vazia', () => {
    expect(errorOf(opt({ name: 'a', required: true }), '  ')).toBe('Preencha este campo.')
    expect(errorOf(opt({ name: 'a' }), '')).toBeUndefined()
    expect(formErrors([opt({ name: 'a', required: true })], {})).toEqual({ a: 'Preencha este campo.' })
  })

  it('texto: tamanho', () => {
    const o = opt({ name: 'a', min: 2, max: 4 })
    expect(errorOf(o, 'x')).toBe('Escreva pelo menos 2 letras.')
    expect(errorOf(o, 'xxxxx')).toBe('Escreva no máximo 4 letras.')
    expect(errorOf(o, 'xxx')).toBeUndefined()
  })

  it('número: inteiro, com vírgula e limites', () => {
    const int = opt({ name: 'a', type: 'integer', min: 1, max: 20 })
    expect(errorOf(int, 'abc')).toBe('Digite um número inteiro.')
    expect(errorOf(int, '1,5')).toBe('Digite um número inteiro.')
    expect(errorOf(int, '0')).toBe('O menor valor é 1.')
    expect(errorOf(int, '21')).toBe('O maior valor é 20.')
    expect(errorOf(int, '20')).toBeUndefined()
    const num = opt({ name: 'a', type: 'number' })
    expect(errorOf(num, '1,5')).toBeUndefined()
    expect(errorOf(num, '-0.5')).toBeUndefined()
    for (const bad of ['1.2.3', 'Infinity', '0x10', '1e999', '--1']) {
      expect(errorOf(num, bad), bad).toBe('Digite um número.')
    }
  })

  it('pessoa, canal, cargo e escolhas: só o que foi escolhido na lista', () => {
    const o = opt({ name: 'a', type: 'user', required: true })
    expect(errorOf(o, 'Ana')).toBe('Escolha um item da lista.')
    expect(errorOf(o, 'Ana', 'u1')).toBeUndefined()
    expect(errorOf(opt({ name: 'a', choices: [{ name: 'Azul', value: 'z' }] }), 'Az')).toBe(
      'Escolha um item da lista.'
    )
  })

  it('sim ou não', () => {
    const o = opt({ name: 'a', type: 'boolean', required: true })
    expect(errorOf(o, '')).toBe('Preencha este campo.')
    expect(errorOf(o, '', false)).toBeUndefined()
  })
})

describe('formValues', () => {
  it('cada tipo no formato da API; opção vazia não vai', () => {
    const options = [
      opt({ name: 'texto' }),
      opt({ name: 'int', type: 'integer' }),
      opt({ name: 'num', type: 'number' }),
      opt({ name: 'sim', type: 'boolean' }),
      opt({ name: 'quem', type: 'user' }),
      opt({ name: 'nivel', type: 'integer', choices: [{ name: 'Fácil', value: 1 }] }),
      opt({ name: 'vazia' })
    ]
    const draft: FormDraft = {
      texto: { text: ' oi ' },
      int: { text: '6' },
      num: { text: '1,5' },
      sim: { text: '', value: false },
      quem: { text: 'Ana', value: 'u1' },
      nivel: { text: 'Fácil', value: 1 },
      vazia: { text: '' }
    }
    expect(formValues(options, draft)).toEqual({
      texto: 'oi', int: 6, num: 1.5, sim: false, quem: 'u1', nivel: 1
    })
  })
})

describe('ajuda e teclado', () => {
  it('o tipo e os limites em palavras', () => {
    expect(optionHint(opt({ name: 'a' }))).toBe('Texto')
    expect(optionHint(opt({ name: 'a', type: 'integer', min: 1, max: 20 }))).toBe('Número inteiro, de 1 a 20')
    expect(optionHint(opt({ name: 'a', type: 'number', min: 0 }))).toBe('Número, a partir de 0')
    expect(optionHint(opt({ name: 'a', type: 'number', max: 9 }))).toBe('Número, até 9')
    expect(optionHint(opt({ name: 'a', max: 9 }))).toBe('Texto, até 9 letras')
    expect(optionHint(opt({ name: 'a', type: 'user' }))).toBe('Pessoa')
    expect(optionHint(opt({ name: 'a', type: 'novo' as never }))).toBe('Texto')
    expect(optionHint(opt({ name: 'a', type: 'integer', choices: [{ name: 'x', value: 1 }] }))).toBe('Escolha da lista')
  })
  it('teclado do celular pelo tipo', () => {
    expect(inputMode(opt({ name: 'a', type: 'integer' }))).toBe('numeric')
    expect(inputMode(opt({ name: 'a', type: 'number' }))).toBe('decimal')
    // Teclado só de números do celular não tem o "-".
    expect(inputMode(opt({ name: 'a', type: 'integer', min: -5 }))).toBe('text')
    expect(inputMode(opt({ name: 'a' }))).toBe('text')
  })
  it('Enter vai para o próximo campo que falta; sem nenhum, manda', () => {
    const options = [opt({ name: 'a', required: true }), opt({ name: 'b' }), opt({ name: 'c', required: true })]
    expect(nextField(options, { a: { text: 'x' } }, 'a')).toBe('b')
    expect(nextField(options, { a: { text: 'x' } }, 'c')).toBe('c')
    expect(nextField(options, { c: { text: 'x' } }, 'c')).toBe('a')
    expect(nextField(options, { a: { text: 'x' }, c: { text: 'y' } }, 'c')).toBeNull()
  })
})

describe('listas', () => {
  const item = (label: string, detail?: string): PickItem => ({ value: label, label, detail })
  it('qual lista cada opção usa', () => {
    expect(pickerKind(opt({ name: 'a', type: 'user' }))).toBe('user')
    expect(pickerKind(opt({ name: 'a', type: 'channel' }))).toBe('channel')
    expect(pickerKind(opt({ name: 'a', type: 'role' }))).toBe('role')
    expect(pickerKind(opt({ name: 'a', choices: [{ name: 'x', value: 1 }] }))).toBe('choice')
    expect(pickerKind(opt({ name: 'a', type: 'user', choices: [] }))).toBe('user')
    expect(pickerKind(opt({ name: 'a' }))).toBeNull()
  })
  it('busca no nome e no @, sem acento; quem começa vem antes; no máximo 25', () => {
    const items = [item('Mariana', 'mari'), item('Ána', 'aninha'), item('Bia', 'ana_b')]
    expect(pickerItems(items, 'ana').map((i) => i.label)).toEqual(['Ána', 'Bia', 'Mariana'])
    expect(pickerItems(items, '')).toHaveLength(3)
    expect(pickerItems(Array.from({ length: 40 }, (_, i) => item(`x${i}`)), 'x')).toHaveLength(25)
  })
})
