import { describe, expect, it } from 'vitest'
import { dropLayer, findLayer, mirrorLayer, newLayerId, putLayer, turnLayer, type StrokeLayer, type TextLayer } from './layers'

const text: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#fff', filled: false, x: 0.2, y: 0.3, size: 0.1, angle: 0.5 }
const stroke: StrokeLayer = { kind: 'stroke', color: '#000', width: 0.1, points: [{ x: 0, y: 0 }] }

describe('camadas', () => {
  it('a peça gira e muda de lado com a foto, e quatro giros a devolvem', () => {
    const turned = turnLayer(text) as TextLayer
    expect([turned.x, turned.y]).toEqual([0.7, 0.2])
    expect(turned.angle).toBeCloseTo(0.5 + Math.PI / 2)
    const back = turnLayer(turnLayer(turnLayer(turned))) as TextLayer
    expect(back.x).toBeCloseTo(0.2)
    expect(back.angle).toBeCloseTo(0.5)
    expect(mirrorLayer(text)).toMatchObject({ x: 0.8, y: 0.3, angle: -0.5 })
  })

  it('nova entra por cima; a que já existe é trocada no lugar; apagar só tira ela', () => {
    const b = { ...text, id: 'b' }
    const layers = putLayer(putLayer([stroke], text), b)
    expect(layers).toEqual([stroke, text, b])
    const changed = { ...text, text: 'tchau' }
    expect(putLayer(layers, changed)).toEqual([stroke, changed, b])
    expect(dropLayer(layers, 'a')).toEqual([stroke, b])
    expect(findLayer(layers, 'b')).toBe(b)
    expect(findLayer(layers, null)).toBeNull()
    expect(newLayerId()).not.toBe(newLayerId())
  })
})
