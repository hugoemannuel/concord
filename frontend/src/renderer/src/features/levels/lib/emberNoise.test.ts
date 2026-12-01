import { describe, expect, it } from 'vitest'
import { rng } from './sceneKit'
import { clampByte, makeFbm, paintPixels, ramp, step, type Rgba } from './emberNoise'

describe('ruído e rampas das texturas do marco 60', () => {
  it('o ruído fica entre 0 e 1, é o mesmo com a mesma semente e emenda no ladrilho', () => {
    const f = makeFbm(rng(3))
    const g = makeFbm(rng(3))
    for (let i = 0; i < 50; i++) {
      const u = i / 50
      const v = (i * 7) / 50 % 1
      const n = f(u, v, 5, 8)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThanOrEqual(1)
      expect(g(u, v, 5, 8)).toBe(n)
      // Periódico: a borda direita é igual à esquerda (sem costura).
      expect(f(1, v, 4, 8)).toBeCloseTo(f(0, v, 4, 8), 6)
    }
    expect(f(0.3, 0.6, 3, 4)).not.toBe(makeFbm(rng(4))(0.3, 0.6, 3, 4))
  })

  it('a rampa interpola entre as paradas e prende nas pontas', () => {
    const stops = [0, 0, 0, 0, 0.5, 100, 50, 0, 1, 200, 100, 50]
    const out: Rgba = [0, 0, 0, 0]
    ramp(stops, -1, out)
    expect(out.slice(0, 3)).toEqual([0, 0, 0])
    ramp(stops, 0.25, out)
    expect(out.slice(0, 3)).toEqual([50, 25, 0])
    ramp(stops, 0.75, out)
    expect(out.slice(0, 3)).toEqual([150, 75, 25])
    ramp(stops, 2, out)
    expect(out.slice(0, 3)).toEqual([200, 100, 50])
  })

  it('degrau suave e byte', () => {
    expect(step(0, 1, -1)).toBe(0)
    expect(step(0, 1, 2)).toBe(1)
    expect(step(0, 1, 0.5)).toBe(0.5)
    expect(clampByte(-4)).toBe(0)
    expect(clampByte(300)).toBe(255)
    expect(clampByte(12)).toBe(12)
  })

  it('pinta pixel a pixel quando há ImageData, e não faz nada sem', () => {
    const data = new Uint8ClampedArray(2 * 2 * 4)
    let put = 0
    const g = {
      createImageData: () => ({ data }),
      putImageData: () => {
        put++
      }
    } as unknown as CanvasRenderingContext2D
    paintPixels(g, 2, 2, (u, v, out) => {
      out[0] = u * 255
      out[1] = v * 255
      out[2] = 7
      out[3] = 255
    })
    expect(put).toBe(1)
    expect(Array.from(data.slice(4, 8))).toEqual([128, 0, 7, 255])
    expect(Array.from(data.slice(8, 12))).toEqual([0, 128, 7, 255])
    const none = { createImageData: () => ({}) } as unknown as CanvasRenderingContext2D
    expect(() => paintPixels(none, 2, 2, () => {})).not.toThrow()
  })
})
