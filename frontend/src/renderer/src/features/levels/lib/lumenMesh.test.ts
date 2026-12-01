import { describe, expect, it } from 'vitest'
import { makeMesh, ringRadii } from './lumenMesh'
import { rng } from './sceneKit'

const area = (p: Float32Array, a: number, b: number, c: number): number =>
  ((p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) -
    (p[c * 2] - p[a * 2]) * (p[b * 2 + 1] - p[a * 2 + 1])) /
  2

describe('malha de cortes do marco 70', () => {
  it('os anéis crescem e passam do canto mais longe', () => {
    const radii = ringRadii(120, 760)
    expect(radii[0]).toBe(0)
    for (let i = 2; i < radii.length; i++) expect(radii[i]).toBeGreaterThan(radii[i - 1])
    // Mesmo com o anel puxado para dentro (84%), o de fora passa do canto.
    expect(radii[radii.length - 1] * 0.84).toBeGreaterThanOrEqual(760)
  })

  it('os triângulos cobrem o disco sem se sobrepor (área igual à do anel de fora)', () => {
    for (const [first, reach, seed] of [
      [120, 760, 1],
      [60, 420, 2],
      [200, 1130, 3]
    ]) {
      const m = makeMesh(first, reach, rng(seed))
      let sum = 0
      for (let i = 0; i < m.tris.length; i += 3) {
        const a = area(m.pts, m.tris[i], m.tris[i + 1], m.tris[i + 2])
        expect(Math.abs(a), `tri ${i / 3}`).toBeGreaterThan(0)
        sum += Math.abs(a)
      }
      // Polígono do anel de fora, em ordem de ângulo.
      const n = m.pts.length / 2
      const outer: number[] = []
      const last = ringRadii(first, reach).length - 1
      const count = 5 + 3 * last
      for (let v = n - count; v < n; v++) outer.push(v)
      outer.sort(
        (a, b) =>
          Math.atan2(m.pts[a * 2 + 1], m.pts[a * 2]) - Math.atan2(m.pts[b * 2 + 1], m.pts[b * 2])
      )
      let poly = 0
      for (let k = 0; k < outer.length; k++) {
        poly += Math.abs(area(m.pts, 0, outer[k], outer[(k + 1) % outer.length]))
      }
      expect(sum / poly).toBeCloseTo(1, 3)
    }
  })

  it('cada aresta aparece uma vez e há cortes radiais e de volta', () => {
    const m = makeMesh(120, 760, rng(4))
    const keys = new Set<string>()
    for (let e = 0; e < m.edges.length; e += 2) {
      const a = Math.min(m.edges[e], m.edges[e + 1])
      const b = Math.max(m.edges[e], m.edges[e + 1])
      keys.add(`${a}-${b}`)
    }
    expect(keys.size).toBe(m.edges.length / 2)
    const radial = Array.from(m.edgeRadial).filter((v) => v === 1).length
    expect(radial).toBeGreaterThan(20)
    expect(m.edgeRadial.length - radial).toBeGreaterThan(20)
  })
})
