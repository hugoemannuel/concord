import { createRailDragSession, railDropLook, type RailDrag } from './railDragSession'
import { railItemAt, railRects } from './railRects'
import type { RailLayoutItem } from './serverRailLayout'

const srv = (server_id: string): RailLayoutItem => ({ kind: 'server', server_id })
const ITEMS: RailLayoutItem[] = [srv('a'), srv('b'), { kind: 'folder', id: 'p', name: 'Jogos', server_ids: ['c', 'd'] }]
// a 0–48, b 56–104, pasta aberta 112–278 (cabeçalho até 160, c 168–216, d 224–272).
const BOXES = new Map([
  ['a', { y: 0, height: 48 }],
  ['b', { y: 56, height: 48 }],
  ['p', { y: 112, height: 166 }],
  ['c', { y: 56, height: 48 }],
  ['d', { y: 112, height: 48 }]
])

function session(collapsed: Record<string, boolean> = {}) {
  const deps = { onChange: jest.fn<void, [RailDrag | null]>(), onDrop: jest.fn(), onHold: jest.fn() }
  return { ...deps, drag: createRailDragSession({ ...deps, items: () => ITEMS, rects: () => railRects(ITEMS, BOXES, collapsed) }) }
}

describe('railItemAt', () => {
  it('acha o servidor, a pasta e o servidor de dentro dela; no vão, nada', () => {
    const open = railRects(ITEMS, BOXES, {})
    expect(railItemAt(20, open)).toEqual({ kind: 'server', serverId: 'a', folderId: null })
    expect(railItemAt(130, open)).toEqual({ kind: 'folder', folderId: 'p' })
    expect(railItemAt(180, open)).toEqual({ kind: 'server', serverId: 'c', folderId: 'p' })
    expect(railItemAt(52, open)).toBeNull()
    expect(railItemAt(130, railRects(ITEMS, BOXES, { p: true }))).toEqual({ kind: 'folder', folderId: 'p' })
  })
})

describe('createRailDragSession', () => {
  it('segurar e soltar sem arrastar abre o menu, mesmo com o dedo tremendo', () => {
    const { drag, onHold, onDrop } = session()
    expect(drag.start(20)).toBe(true)
    drag.move(26, 20)
    drag.end()
    expect(onHold).toHaveBeenCalledWith({ kind: 'server', serverId: 'a', folderId: null })
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('arrastar para depois do outro muda a ordem e avisa', () => {
    const { drag, onChange, onDrop, onHold } = session()
    drag.start(20)
    drag.move(100, 20)
    const state = onChange.mock.lastCall![0]
    expect([railDropLook(state, 'a'), railDropLook(state, 'b'), railDropLook(state, 'c')]).toEqual(['source', 'after', null])
    drag.end()
    expect(onDrop).toHaveBeenCalledWith([ITEMS[1], ITEMS[0], ITEMS[2]], 'Ordem atualizada.')
    expect(onHold).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('soltar no meio de outro servidor cria a pasta; longe do trilho, nada muda', () => {
    const { drag, onDrop } = session()
    drag.start(20)
    drag.move(80, 20)
    drag.end()
    expect(onDrop.mock.calls[0]![0][0]).toMatchObject({ kind: 'folder', server_ids: ['b', 'a'] })
    onDrop.mockClear()
    drag.start(20)
    drag.move(80, 20)
    drag.move(80, 300)
    drag.end()
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('o gesto morreu (chegou outra tela): não muda nem abre o menu', () => {
    const { drag, onChange, onDrop, onHold } = session()
    drag.start(20)
    drag.move(100, 20)
    drag.cancel()
    drag.end()
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(onDrop).not.toHaveBeenCalled()
    expect(onHold).not.toHaveBeenCalled()
  })
})
