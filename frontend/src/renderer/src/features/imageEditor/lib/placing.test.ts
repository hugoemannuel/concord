import { describe, expect, it } from 'vitest'
import { FULL_BOX } from './cropBox'
import type { TextLayer } from './layers'
import { gestureItem, isTap, itemAt, itemOnStage, moveItem, regrip, resizeItem, turnItem, type Finger } from './placing'
import type { Viewport } from './viewport'

const image = { width: 1000, height: 500 }
/** Foto inteira num palco com metade do tamanho. */
const viewport: Viewport = { image, view: { x: 0, y: 0, w: 1000, h: 500 }, stage: { width: 500, height: 250 } }
const item: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#ffffff', filled: false, x: 0.5, y: 0.5, size: 0.1, angle: 0 }
const finger = (id: number, from: [number, number], to = from): Finger => ({
  id,
  from: { x: from[0], y: from[1] },
  to: { x: to[0], y: to[1] }
})
const gesture = (fingers: Finger[], pivot: { x: number; y: number } | null = null): TextLayer =>
  gestureItem({ base: item, fingers, pivot }, viewport, FULL_BOX)

describe('gestureItem', () => {
  it('um dedo arrasta, sem o centro sair da foto', () => {
    expect(gesture([finger(1, [0, 0], [50, 25])])).toMatchObject({ x: 0.6, y: 0.6, size: 0.1 })
    expect(gesture([finger(1, [0, 0], [9999, -9999])])).toMatchObject({ x: 1, y: 0 })
    expect(gesture([])).toBe(item)
  })

  it('dois dedos aumentam, giram e levam junto', () => {
    const got = gesture([finger(1, [100, 100], [100, 100]), finger(2, [200, 100], [100, 300])])
    expect(got.size).toBeCloseTo(0.2)
    expect(got.angle).toBeCloseTo(Math.PI / 2)
    expect(got.x).toBeCloseTo(0.4)
    expect(got.y).toBeCloseTo(0.9)
  })

  it('a alça estica e gira em volta do centro, encaixando no ângulo reto', () => {
    const got = gesture([finger(1, [350, 125], [252, 325])], { x: 250, y: 125 })
    expect(got).toMatchObject({ x: 0.5, y: 0.5 })
    expect(got.angle).toBeCloseTo(Math.PI / 2, 10)
    expect(got.size).toBeCloseTo(0.2, 3)
    expect(gesture([finger(1, [350, 125], [350, 225])], { x: 250, y: 125 }).angle).toBeCloseTo(Math.PI / 4)
  })

  it('pôr outro dedo recomeça dali, sem pular', () => {
    const moved = gesture([finger(1, [0, 0], [50, 0])])
    const next = regrip({ base: item, fingers: [], pivot: null }, moved, [finger(1, [0, 0], [50, 0]), finger(2, [90, 0])])
    expect(gestureItem(next, viewport, FULL_BOX)).toEqual(moved)
  })
})

describe('botões e limites', () => {
  it('o tamanho tem mínimo e máximo; o ângulo dá a volta', () => {
    expect(resizeItem(item, 0.0001).size).toBe(0.015)
    expect(resizeItem(item, 1000).size).toBe(1.5)
    expect(turnItem({ ...item, angle: Math.PI * 0.9 }, Math.PI / 4).angle).toBeCloseTo(-Math.PI * 0.85)
    expect(moveItem(item, { x: 1, y: 0 }, { x: 0.2, y: 0.2, w: 0.4, h: 0.4 }).x).toBeCloseTo(0.6)
  })

  it('mexer pouco com um dedo ainda é toque', () => {
    expect(isTap([finger(1, [0, 0], [2, 2])])).toBe(true)
    expect(isTap([finger(1, [0, 0], [20, 0])])).toBe(false)
    expect(isTap([finger(1, [0, 0]), finger(2, [0, 0])])).toBe(false)
  })
})

describe('onde a peça está', () => {
  const box = { width: 200, height: 40 }
  const placed = (over: Partial<TextLayer> = {}): { item: TextLayer; place: ReturnType<typeof itemOnStage> } => {
    const layer = { ...item, ...over }
    return { item: layer, place: itemOnStage(layer, box, viewport) }
  }

  it('centro e tamanho em pixels da tela', () => {
    expect(placed().place).toEqual({ x: 250, y: 125, width: 100, height: 20 })
  })

  it('acha a de cima, respeita o giro e alarga a pequena para o dedo', () => {
    const [low, high] = [placed({ id: 'baixo' }), placed({ id: 'cima' })]
    expect(itemAt([low, high], { x: 290, y: 125 }, 0)?.id).toBe('cima')
    const turned = placed({ angle: Math.PI / 2 })
    expect(itemAt([turned], { x: 290, y: 125 }, 0)).toBeNull()
    expect(itemAt([turned], { x: 250, y: 165 }, 0)?.id).toBe('a')
    expect(itemAt([low], { x: 250, y: 145 }, 0)).toBeNull()
    expect(itemAt([low], { x: 250, y: 145 }, 44)?.id).toBe('baixo')
  })
})
