import { customIdOf, customKey, EXTERNAL_REASON, externalNotice, frequentItems, serverSections } from './pickerSections'

const e = (id: string, name: string, server_id: string) => ({ id, name, server_id })
const groups = [
  { server: { id: 's1', name: 'Um' }, items: [e('a', 'gato', 's1'), e('b', 'cachorro', 's1')] },
  { server: { id: 's2', name: 'Dois' }, items: [e('c', 'gatinho', 's2')] },
  { server: { id: 's3', name: 'Vazio' }, items: [] }
]
const all = { groups, search: '', allowExternal: true }
const ids = (sections: ReturnType<typeof serverSections>) => sections.map((s) => s.server.id)

describe('seções do seletor', () => {
  it('servidor atual primeiro, mesmo vazio; os outros, só com itens', () => {
    expect(ids(serverSections({ ...all, current: { id: 's2', name: 'Dois' } }))).toEqual(['s2', 's1'])
    expect(ids(serverSections({ ...all, current: { id: 's9', name: 'Novo' } }))).toEqual(['s9', 's1', 's2'])
    expect(ids(serverSections(all))).toEqual(['s1', 's2'])
  })

  it('busca pelo nome, sem acento e sem os dois-pontos; o que não achou some', () => {
    const found = serverSections({ ...all, search: ':gat', current: { id: 's9', name: 'Novo' } })
    expect(found.flatMap((s) => s.items.map((x) => x.id))).toEqual(['a', 'c'])
    expect(ids(found)).toEqual(['s1', 's2'])
  })

  it('sem permissão de itens de fora: só o servidor atual, com o aviso (se há algo escondido)', () => {
    expect(ids(serverSections({ ...all, current: groups[0].server, allowExternal: false }))).toEqual(['s1'])
    expect(externalNotice(groups, 's1', false)).toBe(EXTERNAL_REASON)
    expect(externalNotice(groups.slice(0, 1), 's1', false)).toBeUndefined()
    expect(externalNotice(groups, 's1', true)).toBeUndefined()
  })

  it('usados com frequência: o ranking sem o que não existe mais, completado com os padrões', () => {
    const known: Record<string, string> = { a: 'A', b: 'B', c: 'C' }
    expect(frequentItems(['b', 'sumiu', 'a'], (k) => known[k], ['a', 'c'], 3)).toEqual(['B', 'A', 'C'])
    expect(frequentItems(['b', 'a'], (k) => known[k], ['c'], 1)).toEqual(['B'])
  })

  it('chave do emoji personalizado', () => {
    expect(customIdOf(customKey('e1'))).toBe('e1')
    expect(customIdOf('👍')).toBeNull()
  })
})
