import { boardColumns, columnsPerPage, matchesSearch, settledIndex } from './boardView'
import { proposalFixture as card } from './proposalFixture'

describe('matchesSearch', () => {
  const p = card({ title: 'Modo claro', description: 'Para usar no sol', author_name: 'Zé' })
  it('acha por palavras do título, da descrição e do autor, sem ligar para acento e maiúsculas', () => {
    expect(matchesSearch(p, 'MODO sol')).toBe(true)
    expect(matchesSearch(p, 'ze')).toBe(true)
    expect(matchesSearch(p, 'modo lua')).toBe(false)
  })
})

describe('boardColumns', () => {
  const list = [
    card({ id: 'v2', voting_ends_at: '2026-10-09T00:00:00Z' }),
    card({ id: 'v1', voting_ends_at: '2026-10-08T00:00:00Z' }),
    card({ id: 'd', status: 'done', title: 'Temas' }),
    card({ id: 'r', status: 'rejected' })
  ]
  const ids = (query = '', rejected = false) => boardColumns(list, query, rejected).map((c) => c.cards.map((p) => p.id))

  it('separa por coluna, com o prazo que acaba primeiro no topo', () => {
    expect(ids()).toEqual([['v1', 'v2'], [], [], ['d']])
  })
  it('a coluna Recusada só entra quando pedida', () => {
    expect(ids('', true)).toEqual([['v1', 'v2'], [], [], ['d'], ['r']])
  })
  it('a busca vale para todas as colunas; só espaços não filtram', () => {
    expect(ids('temas')).toEqual([[], [], [], ['d']])
    expect(ids('   ')).toEqual(ids())
  })
})

describe('columnsPerPage', () => {
  it('uma no celular, mais no tablet, nunca mais do que existem', () => {
    expect(columnsPerPage(360, 4)).toBe(1)
    expect(columnsPerPage(800, 4)).toBe(2)
    expect(columnsPerPage(3000, 4)).toBe(4)
    expect(columnsPerPage(0, 4)).toBe(1)
  })
})

describe('settledIndex', () => {
  it('arrastou: a coluna que apareceu', () => {
    expect(settledIndex(0, 365, 360, 1)).toBe(1)
  })
  it('no tablet, a aba tocada continua marcada se a coluna dela ficou na tela', () => {
    expect(settledIndex(3, 800, 400, 2)).toBe(3)
    expect(settledIndex(0, 800, 400, 2)).toBe(2)
  })
})
