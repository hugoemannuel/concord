import { describe, expect, it } from 'vitest'
import { fakeCtx } from './fakeCanvas'
import { dither, drawSoft, primeGlows } from './emberGlow'

describe('brilhos e dithering do marco 60', () => {
  it('o ruído mexe no máximo 2 em cada canal e deixa o transparente intacto', () => {
    const data = new Uint8ClampedArray([100, 100, 100, 200, 0, 0, 0, 0, 255, 0, 10, 255])
    let put = 0
    const g = {
      getImageData: () => ({ data }),
      putImageData: () => {
        put++
      }
    } as unknown as CanvasRenderingContext2D
    const before = Array.from(data)
    dither(g, 3, 1, 0)
    expect(put).toBe(1)
    for (let i = 0; i < data.length; i++) expect(Math.abs(data[i] - before[i])).toBeLessThanOrEqual(2)
    expect(Array.from(data.slice(4, 8))).toEqual([0, 0, 0, 0])
    // Só o alfa (padrão): a cor fica.
    const rgb = Array.from(data)
    dither(g, 3, 1)
    expect([data[0], data[1], data[2]]).toEqual([rgb[0], rgb[1], rgb[2]])
  })

  it('sem pixels lidos (contexto falso), não faz nada', () => {
    const { ctx, calls } = fakeCtx()
    dither(ctx, 4, 4)
    expect(calls.putImageData ?? 0).toBe(0)
  })

  it('o degradê de cada cor é criado uma vez; por quadro só posiciona', () => {
    const { ctx, calls } = fakeCtx()
    primeGlows(ctx, ['#123456', '#654321', '#123456'])
    const made = calls.createRadialGradient ?? 0
    expect(made).toBe(2)
    drawSoft(ctx, '#123456', 10, 20, 50, 0.5, 0.5)
    drawSoft(ctx, '#654321', 10, 20, 50, 1)
    expect(calls.createRadialGradient).toBe(made)
    expect(calls.fillRect).toBe(2)
    expect(calls.translate).toBe(2)
    expect(calls.restore).toBe(calls.save)
  })

  it('apagado ou minúsculo não desenha', () => {
    const { ctx, calls } = fakeCtx()
    drawSoft(ctx, '#abcdef', 0, 0, 100, 0.001)
    drawSoft(ctx, '#abcdef', 0, 0, 0.2, 1)
    expect(calls.fillRect ?? 0).toBe(0)
  })
})
