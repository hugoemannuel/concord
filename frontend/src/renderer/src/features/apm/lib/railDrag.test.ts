import { describe, expect, it } from 'vitest'
import { dragSelection, endDrag, moveDrag, startDrag, startEdgeDrag, syncDraft } from './railDrag'

describe('arrastar na linha do tempo', () => {
  it('arrastar para qualquer lado escolhe do começo ao fim', () => {
    const drag = moveDrag(startDrag(10), 4)
    expect(dragSelection(drag, 4)).toEqual({ start: 4, end: 10 })
    expect(endDrag(drag, 4, 72)).toEqual({ start: 4, end: 10 })
  })

  it('voltar ao ponto de partida ainda é arraste, não um toque', () => {
    const drag = moveDrag(moveDrag(startDrag(10), 20), 10)
    expect(endDrag(drag, 10, 72)).toEqual({ start: 10, end: 10 })
  })

  it('limpar o trecho não traz de volta o rascunho do arraste', () => {
    const dragged = { base: '', selection: { start: 4, end: 10 } }
    expect(syncDraft(dragged, '')).toBe(dragged)
    // A URL ganhou o trecho e depois voltou ao período todo.
    const chosen = syncDraft(dragged, 'a/b')
    expect(chosen).toEqual({ base: 'a/b', selection: null })
    expect(syncDraft(chosen, '').selection).toBeNull()
  })

  it('um toque parado escolhe um pedaço em volta', () => {
    const drag = moveDrag(startDrag(10), 10)
    expect(dragSelection(drag, 10)).toBeNull()
    expect(endDrag(drag, 10, 72)).toEqual({ start: 9, end: 11 })
  })

  it('a ponta mexe só no lado dela, e só tocar nela não muda nada', () => {
    const sel = { start: 5, end: 9 }
    const start = startEdgeDrag('start', sel, { left: 100, right: 124 }, 110)
    expect(start.offset).toBe(14)
    expect(endDrag(start, 5, 72)).toBeNull()
    expect(endDrag(moveDrag(start, 2), 2, 72)).toEqual({ start: 2, end: 9 })
    const end = startEdgeDrag('end', sel, { left: 200, right: 224 }, 210)
    expect(end.offset).toBe(-11)
    expect(endDrag(moveDrag(end, 20), 20, 72)).toEqual({ start: 5, end: 20 })
    // Passou para o outro lado: o trecho vira, sem ficar ao contrário.
    expect(endDrag(moveDrag(end, 1), 1, 72)).toEqual({ start: 1, end: 5 })
  })
})
