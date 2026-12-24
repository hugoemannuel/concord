import { describe, expect, it } from 'vitest'
import type { RuleButton, RuleRow } from '../api/rules'
import { addButton, buttonsOf, rowsOf, withTarget } from './buttons'

const button = (label: string): RuleButton => ({ type: 2, style: 1, label, custom_id: label })
const row = (...labels: string[]): RuleRow => ({ type: 1, components: labels.map(button) })
const shape = (rows: RuleRow[]): string => rows.map((r) => r.components.map((b) => b.label).join('')).join('|')

describe('botões da mensagem', () => {
  it('são uma lista só, com o caminho de cada um', () => {
    expect(buttonsOf([row('a'), row('b', 'c')]).map((b) => b.path)).toEqual([
      '[0].components[0]',
      '[1].components[0]',
      '[1].components[1]'
    ])
  })
  it('mudar um texto não desfaz as linhas; tirar um reagrupa', () => {
    const rows = [row('a'), row('b', 'c')]
    expect(shape(rowsOf([button('x'), button('b'), button('c')], rows))).toBe('x|bc')
    expect(shape(rowsOf(buttonsOf(rows).slice(1).map((b) => b.button), rows))).toBe('bc')
    expect(rowsOf([], rows)).toEqual([])
  })
  it('o sexto botão vai para outra linha', () => {
    let rows: RuleRow[] = []
    for (let i = 0; i < 6; i++) rows = addButton(rows)
    expect(rows.map((r) => r.components.length)).toEqual([5, 1])
  })
  it('virar link e voltar mantém o botão ligado à regra dele', () => {
    const link = withTarget(button('a'), 'link')
    expect(link).toMatchObject({ style: 5, url: 'https://', custom_id: 'a' })
    expect(withTarget({ ...link, url: 'https://x.com' }, 'link').url).toBe('https://x.com')
    expect(withTarget(link, 'regra')).toMatchObject({ style: 1, custom_id: 'a' })
    expect(withTarget({ type: 2, style: 5 }, 'regra').custom_id).toMatch(/^botao-/)
  })
})
