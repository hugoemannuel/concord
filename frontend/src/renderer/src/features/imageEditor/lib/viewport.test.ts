import { describe, expect, it } from 'vitest'
import { ORIGINAL, rotateRight } from './editState'
import { toImagePoint, viewportOf, viewScale } from './viewport'

const natural = { width: 400, height: 200 }
const room = { width: 100, height: 100 }
const cropped = { ...ORIGINAL, crop: { x: 0.5, y: 0, w: 0.5, h: 1 } }

describe('viewport', () => {
  it('fora do recorte mostra só o pedaço escolhido; recortando, a foto inteira', () => {
    const part = viewportOf(natural, cropped, room, false)
    expect(part).toEqual({ image: natural, view: { x: 200, y: 0, w: 200, h: 200 }, stage: room })
    expect(viewScale(part)).toBe(0.5)
    expect(viewportOf(natural, cropped, room, true).stage).toEqual({ width: 100, height: 50 })
  })

  it('girada, a imagem fica em pé', () => {
    expect(viewportOf(natural, rotateRight(ORIGINAL), room, true).stage).toEqual({ width: 50, height: 100 })
  })

  it('o ponto tocado vira posição na imagem inteira', () => {
    const v = viewportOf(natural, cropped, room, false)
    expect(toImagePoint(v, { x: 50, y: 25 })).toEqual({ x: 0.75, y: 0.25 })
  })
})
