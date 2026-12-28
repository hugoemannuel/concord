import { columnsFor, pickerRows, rowLayouts, sectionAt, sectionOffset } from './pickerRows'

const items = (n: number) => Array.from({ length: n }, (_, i) => `e${i}`)
const heights = { header: 30, empty: 50, items: 44 }

describe('linhas do seletor', () => {
  it('um servidor com 250 emojis vira 42 linhas de até 6, depois do nome dele', () => {
    const rows = pickerRows([{ id: 's1', title: 'Um', items: items(250) }], 6)
    expect(rows[0]).toEqual({ key: 's1', section: 's1', kind: 'header', text: 'Um' })
    expect(rows).toHaveLength(1 + 42)
    expect(rows.at(-1)).toMatchObject({ kind: 'items', items: ['e246', 'e247', 'e248', 'e249'] })
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length)
  })

  it('seção vazia diz que está vazia', () => {
    expect(pickerRows([{ id: 's1', title: 'Um', items: [], empty: 'Nada ainda.' }], 6).map((r) => r.kind)).toEqual(['header', 'empty'])
  })

  it('o trilho sabe onde começa cada seção e qual está no alto da tela', () => {
    const rows = pickerRows([{ id: 'a', title: 'A', items: items(7) }, { id: 'b', title: 'B', items: items(1) }], 6)
    const layouts = rowLayouts(rows, heights)
    expect(sectionOffset(rows, layouts, 'b')).toBe(30 + 44 + 44)
    expect(sectionOffset(rows, layouts, 'sumiu')).toBe(0)
    expect(sectionAt(rows, layouts, 0)).toBe('a')
    expect(sectionAt(rows, layouts, 117)).toBe('a')
    expect(sectionAt(rows, layouts, 118)).toBe('b')
    expect(sectionAt(rows, layouts, 9999)).toBe('b')
    expect(sectionAt([], [], 0)).toBeUndefined()
  })

  it('mais por linha em tela larga, nunca menos que o mínimo', () => {
    expect(columnsFor(336, 56, 6)).toBe(6)
    expect(columnsFor(300, 56, 6)).toBe(6)
    expect(columnsFor(776, 56, 6)).toBe(13)
  })
})
