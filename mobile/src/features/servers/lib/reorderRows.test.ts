import { dragTo, dropOf, edgeScroll, previewRows, reorderRows, startDrag } from './reorderRows'

const categories = [
  { id: 'jogos', name: 'Jogos', position: 0 },
  { id: 'casa', name: 'Casa', position: 1 }
]
const ch = (id: string, category_id: string | null) => ({ id, name: id, type: 'text' as const, category_id })
const rows = reorderRows(categories, [ch('geral', null), ch('lol', 'jogos'), ch('cs', 'jogos'), ch('avisos', 'casa')])
const ids = (list: { id: string }[]) => list.map((r) => r.id)

describe('reorderRows', () => {
  it('soltos no topo e cada categoria com os canais dela', () => {
    expect(ids(rows)).toEqual(['geral', 'jogos', 'lol', 'cs', 'casa', 'avisos'])
  })

  it('arrastar um canal muda a ordem da tela; soltar diz a categoria e o vizinho', () => {
    const drag = { ...startDrag(rows, 'geral'), to: 2 }
    expect(ids(previewRows(rows, drag))).toEqual(['jogos', 'lol', 'geral', 'cs', 'casa', 'avisos'])
    expect(dropOf(rows, drag)).toEqual({ kind: 'channel', id: 'geral', category: 'jogos', before: 'cs' })
  })

  it('no fim de uma categoria não há vizinho; no topo de tudo fica sem categoria', () => {
    expect(dropOf(rows, { id: 'geral', to: 3, base: 0 })).toEqual({ kind: 'channel', id: 'geral', category: 'jogos', before: null })
    expect(dropOf(rows, { id: 'avisos', to: 0, base: 0 })).toEqual({ kind: 'channel', id: 'avisos', category: null, before: 'geral' })
  })

  it('arrastar uma categoria mostra só as categorias', () => {
    expect(ids(previewRows(rows, { id: 'casa', to: 0, base: 3 }))).toEqual(['casa', 'jogos'])
    expect(dropOf(rows, { id: 'casa', to: 0, base: 3 })).toEqual({ kind: 'category', id: 'casa', before: 'jogos' })
    expect(dropOf(rows, { id: 'jogos', to: 1, base: 1 })).toEqual({ kind: 'category', id: 'jogos', before: null })
  })

  it('soltou no mesmo lugar, ou o canal sumiu durante o arraste: não grava nada', () => {
    expect(dropOf(rows, startDrag(rows, 'cs'))).toBeNull()
    expect(dropOf(rows, startDrag(rows, 'casa'))).toBeNull()
    const gone = { id: 'apagado', to: 0, base: 0 }
    expect(dropOf(rows, gone)).toBeNull()
    expect(previewRows(rows, gone)).toBe(rows)
  })

  it('o lugar segue o dedo e não passa das pontas', () => {
    const drag = startDrag(rows, 'geral')
    expect([-30, 10, 130, 9999].map((y) => dragTo(rows, drag, y, 48).to)).toEqual([0, 0, 2, 5])
  })

  it('a categoria arrastada fica debaixo do dedo, e as outras se juntam em volta dela', () => {
    const drag = startDrag(rows, 'casa')
    expect(drag).toEqual({ id: 'casa', to: 1, base: 3 })
    // 'casa' é a quinta linha: parada, o meio dela é 4,5 linhas.
    expect(dragTo(rows, drag, 4.5 * 48, 48)).toBe(drag)
    expect(dragTo(rows, drag, 3.5 * 48, 48).to).toBe(0)
  })

  it('perto da borda a lista anda', () => {
    expect([10, 300, 590].map((y) => Math.sign(edgeScroll(y, 600)))).toEqual([-1, 0, 1])
    expect(edgeScroll(10, 0)).toBe(0)
  })
})
