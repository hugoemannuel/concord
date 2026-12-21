import { emojiPickerRows } from './emojiPickerRows'

const emojis = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, name: `n${i}`, server_id: 's1' }))

describe('emojiPickerRows', () => {
  it('um servidor com 250 emojis vira 42 linhas de até 6, depois do nome dele', () => {
    const rows = emojiPickerRows({ sections: [{ serverId: 's1', serverName: 'Um', emojis: emojis(250) }], categories: [] })
    expect(rows[0]).toEqual({ key: 'server:s1', kind: 'header', text: 'Um' })
    expect(rows).toHaveLength(1 + 42)
    expect(rows.at(-1)).toMatchObject({ kind: 'custom', emojis: [{ id: 'e246' }, { id: 'e247' }, { id: 'e248' }, { id: 'e249' }] })
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length)
  })

  it('o aviso vem primeiro e os emojis comuns por último', () => {
    const rows = emojiPickerRows({
      notice: 'aviso',
      sections: [{ serverId: 's1', serverName: 'Um', emojis: emojis(1) }],
      categories: [{ id: 'c', name: 'Rostos', items: [{ emoji: '😀', label: 'riso', keywords: [] }] }]
    })
    expect(rows.map((r) => r.kind)).toEqual(['notice', 'header', 'custom', 'header', 'base'])
  })
})
