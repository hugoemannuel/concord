import { describe, expect, it } from 'vitest'
import { bakeAt, bakedAll, bakeRows, makeApexBakery, schedule } from './apexBake'

describe('forno da coroação', () => {
  const setup = (): { order: number[]; bakery: ReturnType<typeof makeApexBakery> } => {
    const order: number[] = []
    const bakery = makeApexBakery()
    for (const by of [3000, 100, 900, 5000, 900]) schedule(bakery, by, () => order.push(by))
    return { order, bakery }
  }

  it('pinta em ordem de prazo, uma peça adiantada por quadro', () => {
    const { order, bakery } = setup()
    bakeAt(bakery, 0)
    // A de 100 ms está perto de entrar; a de 900 é a adiantada da vez.
    expect(order).toEqual([100, 900])
    bakeAt(bakery, 16)
    expect(order).toEqual([100, 900, 900])
    expect(bakedAll(bakery)).toBe(false)
  })

  it('pulando para a frente, pinta tudo o que já devia estar pronto', () => {
    const { order, bakery } = setup()
    bakeAt(bakery, 2900)
    expect(order).toEqual([100, 900, 900, 3000, 5000])
    expect(bakedAll(bakery)).toBe(true)
    bakeAt(bakery, 3000)
    expect(order).toHaveLength(5)
  })

  it('quadro a quadro, tudo fica pronto bem antes do prazo', () => {
    const { order, bakery } = setup()
    for (let t = 0; t < 200; t += 16) bakeAt(bakery, t)
    expect(order).toHaveLength(5)
  })

  it('textura pixel a pixel: um pedaço de linhas por tarefa e a imagem posta no fim', () => {
    const put: number[] = []
    const tex = {
      w: 4,
      h: 10,
      g: {
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: (img: { data: Uint8ClampedArray }) => put.push(img.data[0])
      } as unknown as CanvasRenderingContext2D
    }
    const rows: number[] = []
    const bakery = makeApexBakery()
    bakeRows(bakery, 1000, tex, 4, (y, d) => {
      rows.push(y)
      d[y * 16] = 7
    })
    expect(bakery.jobs).toHaveLength(3)
    bakeAt(bakery, 0)
    expect(rows).toEqual([0, 1, 2, 3])
    expect(put).toHaveLength(0)
    bakeAt(bakery, 1000)
    expect(rows).toHaveLength(10)
    expect(put).toEqual([7])
  })

  it('sem ImageData a textura fica vazia e nada quebra', () => {
    const tex = { w: 2, h: 2, g: { createImageData: () => undefined } as unknown as CanvasRenderingContext2D }
    const bakery = makeApexBakery()
    const rows: number[] = []
    bakeRows(bakery, 0, tex, 1, (y) => rows.push(y))
    bakeAt(bakery, 0)
    expect(rows).toHaveLength(0)
    expect(bakedAll(bakery)).toBe(true)
  })
})
