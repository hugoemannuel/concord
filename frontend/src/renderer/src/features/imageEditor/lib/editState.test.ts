import { describe, expect, it } from 'vitest'
import { FULL_BOX, type Point } from './cropBox'
import {
  commit,
  isUntouched,
  mirror,
  nextRatio,
  ORIGINAL,
  orientedSize,
  ratioOptions,
  rotateRight,
  startHistory,
  undo,
  withRatio,
  type EditState
} from './editState'
import type { StrokeLayer } from './layers'

const natural = { width: 400, height: 200 }
const edited: EditState = {
  ...ORIGINAL,
  crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.25 },
  ratio: 4,
  layers: [{ kind: 'stroke', color: '#fff', width: 0.01, points: [{ x: 0.1, y: 0.2 }] }]
}
const dot = (s: EditState): Point => (s.layers[0] as StrokeLayer).points[0]
const times = (n: number, fn: (s: EditState) => EditState, s: EditState): EditState =>
  Array.from({ length: n }).reduce<EditState>((acc) => fn(acc), s)

const expectClose = (got: EditState, want: EditState): void => {
  expect(got.turns).toBe(want.turns)
  expect(got.flip).toBe(want.flip)
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(got.crop[k], k).toBeCloseTo(want.crop[k], 9)
  expect(dot(got).x).toBeCloseTo(dot(want).x, 9)
  expect(dot(got).y).toBeCloseTo(dot(want).y, 9)
}

describe('girar e espelhar', () => {
  it('girar leva junto o recorte, a proporção e o risco', () => {
    const r = rotateRight(edited)
    expect(r.turns).toBe(1)
    expect(r.crop.x).toBeCloseTo(0.55)
    expect(r.crop.y).toBeCloseTo(0.1)
    expect(r.crop.w).toBeCloseTo(0.25)
    expect(r.crop.h).toBeCloseTo(0.5)
    expect(r.ratio).toBeCloseTo(0.25)
    expect(dot(r)).toEqual({ x: 0.8, y: 0.1 })
    expect(orientedSize(natural, r.turns)).toEqual({ width: 200, height: 400 })
  })

  it('quatro giros ou dois espelhos voltam ao que era', () => {
    expectClose(times(4, rotateRight, edited), edited)
    expectClose(times(2, mirror, edited), edited)
  })

  it('espelhar depois de girar espelha o que está na tela: gira-espelha-gira-espelha não muda nada', () => {
    expectClose(times(2, (s) => mirror(rotateRight(s)), edited), edited)
    expect(mirror(rotateRight(ORIGINAL))).toMatchObject({ turns: 3, flip: true })
  })
})

describe('proporções', () => {
  it('travar encaixa o recorte; soltar mantém o recorte', () => {
    const square = withRatio(ORIGINAL, 1, natural)
    expect(square.crop).toEqual({ x: 0.25, y: 0, w: 0.5, h: 1 })
    expect(withRatio(square, null, natural)).toEqual({ ...square, ratio: null })
  })

  it('tocar de novo na escolhida troca deitado por em pé, e o rótulo acompanha', () => {
    expect(ratioOptions(null).map((o) => o.label)).toEqual(['1:1', '4:3', '16:9'])
    const wide = ratioOptions(16 / 9)
    expect(wide.map((o) => o.selected)).toEqual([false, false, true])
    const tall = ratioOptions(nextRatio(wide[2]))
    expect(tall[2]).toMatchObject({ label: '9:16', selected: true })
    expect(nextRatio(tall[2])).toBeCloseTo(16 / 9)
    expect(ratioOptions(1)[0]).toMatchObject({ label: '1:1', selected: true })
    expect(nextRatio(wide[1])).toBeCloseTo(4 / 3)
  })
})

describe('isUntouched', () => {
  it('só a original (mesmo com a proporção escolhida e desfeita) conta como sem edição', () => {
    expect(isUntouched(ORIGINAL)).toBe(true)
    expect(isUntouched(times(4, rotateRight, ORIGINAL))).toBe(true)
    expect(isUntouched({ ...ORIGINAL, crop: { ...FULL_BOX, w: 0.9 } })).toBe(false)
    expect(isUntouched(rotateRight(ORIGINAL))).toBe(false)
    expect(isUntouched(mirror(ORIGINAL))).toBe(false)
    expect(isUntouched({ ...ORIGINAL, layers: edited.layers })).toBe(false)
  })
})

describe('desfazer', () => {
  it('volta um passo de cada vez e para no começo', () => {
    const h = commit(commit(startHistory(ORIGINAL), edited), rotateRight(edited))
    expect(undo(h).now).toBe(edited)
    expect(undo(undo(h)).now).toBe(ORIGINAL)
    expect(undo(undo(undo(h))).now).toBe(ORIGINAL)
  })

  it('segurar a seta conta como um passo só; depois de desfazer começa outro', () => {
    const one = commit(commit(startHistory(ORIGINAL), edited, 'mover'), mirror(edited), 'mover')
    expect(one.past).toHaveLength(1)
    expect(commit(one, ORIGINAL, 'puxar').past).toHaveLength(2)
    expect(commit(undo(one), edited, 'mover').past).toHaveLength(1)
  })

  it('o que não muda nada não vira passo', () => {
    const h = startHistory(ORIGINAL)
    expect(commit(h, ORIGINAL)).toBe(h)
  })
})
