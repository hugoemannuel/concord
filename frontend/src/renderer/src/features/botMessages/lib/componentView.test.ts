import { describe, expect, it } from 'vitest'
import { componentRows, emojiName, emojiText, type ButtonView, nextSelection, selectReady } from './componentView'
import type { SelectOption } from './types'

const button = (over = {}): object => ({ type: 2, style: 1, label: 'Ok', custom_id: 'ok', ...over })
const select = (over = {}): object => ({
  type: 3,
  custom_id: 's',
  options: [
    { label: 'A', value: 'a' },
    { label: 'B', value: 'b', default: true }
  ],
  ...over
})
const rows = (...components: object[]): ReturnType<typeof componentRows> =>
  componentRows([{ type: 1, components }] as never)

describe('componentRows', () => {
  it('botão com custom_id e botão de link', () => {
    expect(rows(button(), button({ style: 5, custom_id: undefined, url: 'https://a.com' }))).toEqual([
      [
        { kind: 'button', style: 1, label: 'Ok', emoji: null, customId: 'ok', disabled: false },
        { kind: 'link', label: 'Ok', emoji: null, href: 'https://a.com', disabled: false }
      ]
    ])
  })

  it('link que não é http/https fica desligado, nunca abre', () => {
    expect(rows(button({ style: 5, url: 'javascript:alert(1)' }))[0][0]).toMatchObject({
      kind: 'link',
      href: null,
      disabled: true
    })
  })

  it('lista: limites dentro do número de opções e escolhas iniciais', () => {
    expect(rows(select({ max_values: 9, min_values: 0 }))[0][0]).toMatchObject({
      kind: 'select',
      customId: 's',
      placeholder: 'Escolha as opções',
      min: 0,
      max: 2,
      initial: ['b']
    })
    expect(rows(select())[0][0]).toMatchObject({ min: 1, max: 1, placeholder: 'Escolha uma opção' })
    expect(rows(select({ placeholder: 'Cor' }))[0][0]).toMatchObject({ placeholder: 'Cor' })
  })

  it('tipo desconhecido, botão sem ação e fileira vazia saem sem derrubar o resto', () => {
    expect(rows({ type: 99 }, button({ custom_id: undefined }), null as never)).toEqual([])
    expect(componentRows([null, { type: 1 }, 'x'] as never)).toEqual([])
    expect(componentRows(undefined)).toEqual([])
  })

  it('texto que não é texto não derruba a tela', () => {
    const [[b, s]] = rows(
      button({ label: { a: 1 }, emoji: { name: 3 } }),
      select({ placeholder: 9, options: [{ label: 'A', value: 'a', description: {} }, { label: 1, value: 2 }] })
    )
    expect(b).toMatchObject({ label: '', emoji: null })
    expect(s).toMatchObject({ placeholder: 'Escolha uma opção', options: [{ label: 'A', description: '' }] })
  })

  it('botão só com emoji tem nome para o leitor de tela', () => {
    const view = (over: object): string | undefined => emojiName(rows(button(over))[0][0] as ButtonView)
    expect(view({ label: '', emoji: '➡️' })).toBe('➡️')
    expect(view({ label: '', emoji: { id: 'x', name: 'gato' } })).toBe('gato')
    expect(view({ label: 'Ir', emoji: '➡️' })).toBeUndefined()
  })

  it('no máximo 5 fileiras de 5', () => {
    const many = Array.from({ length: 7 }, () => ({
      type: 1,
      components: Array.from({ length: 7 }, (_, i) => button({ custom_id: `b${i}` }))
    }))
    const out = componentRows(many as never)
    expect(out).toHaveLength(5)
    expect(out[0]).toHaveLength(5)
  })
})

describe('emojiText', () => {
  it('texto, objeto com nome e emoji do servidor', () => {
    expect(emojiText('🔥')).toEqual({ text: '🔥' })
    expect(emojiText({ name: '🔥', id: null })).toEqual({ text: '🔥' })
    const id = '11111111-2222-3333-4444-555555555555'
    expect(emojiText({ name: 'gato', id })).toEqual({ custom: { id, name: 'gato' } })
    expect(emojiText(`<:gato:${id}>`)).toEqual({ custom: { id, name: 'gato' } })
    expect(emojiText({})).toBeNull()
    expect(emojiText(null)).toBeNull()
  })
})

describe('escolha na lista', () => {
  const options: SelectOption[] = ['a', 'b', 'c'].map((v) => ({ label: v, value: v }))
  it('uma só: troca; várias: liga e desliga até o máximo, na ordem da lista', () => {
    expect(nextSelection(options, ['a'], 'b', 1)).toEqual(['b'])
    expect(nextSelection(options, ['c'], 'a', 2)).toEqual(['a', 'c'])
    expect(nextSelection(options, ['a', 'c'], 'a', 2)).toEqual(['c'])
    expect(nextSelection(options, ['a', 'c'], 'b', 2)).toEqual(['a', 'c'])
  })
  it('só confirma com o mínimo', () => {
    expect(selectReady([], 1)).toBe(false)
    expect(selectReady([], 0)).toBe(true)
    expect(selectReady(['a'], 1)).toBe(true)
  })
})
