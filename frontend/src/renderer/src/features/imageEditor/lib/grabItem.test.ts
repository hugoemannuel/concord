import { describe, expect, it } from 'vitest'
import { grabItem } from './grabItem'
import type { TextLayer } from './layers'

const item: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#fff', filled: false, x: 0, y: 0, size: 1, angle: 0 }
/** Um elemento dentro da área da peça, com as marcas pedidas. */
const inside = (id: string | null, ...marks: string[]): Element =>
  ({
    closest: (selector: string) => {
      if (selector === '[data-item]') return id && { dataset: { item: id } }
      return marks.includes(selector) ? {} : null
    }
  }) as unknown as Element

describe('grabItem', () => {
  it('tocar escolhe; já escolhida, abre; no X, apaga', () => {
    expect(grabItem(inside('a'), [item], undefined)).toEqual({ item, grip: false, tap: 'select' })
    expect(grabItem(inside('a'), [item], 'a')?.tap).toBe('open')
    expect(grabItem(inside('a', '[data-remove]'), [item], 'a')?.tap).toBe('remove')
  })

  it('reconhece a alça e o vazio', () => {
    expect(grabItem(inside('a', '[data-grip]'), [item], 'a')?.grip).toBe(true)
    expect(grabItem(inside(null), [item], 'a')).toBeNull()
    expect(grabItem(inside('sumiu'), [item], 'a')).toBeNull()
  })
})
