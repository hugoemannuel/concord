import type { CrackNet } from './geodeCracks'

/**
 * Pedaços de uma superfície estilhaçada (marco 50), montados uma vez a partir
 * de uma rede de fendas: as principais saem do ponto do golpe e dois anéis
 * tortos cortam entre elas, dando o miolo (cunhas) e o anel de fora. Serve
 * para o vidro da tela e para os estilhaços do monólito.
 */

export interface Cell {
  /** Polígono em pares x, y. */
  pts: Float32Array
  cx: number
  cy: number
  /** 0 = miolo (voa na câmera), 1 = anel do meio (cai). */
  ring: number
  delay: number
  spin: number
}

/** Ponto da principal `m` na distância `d` (interpolado). */
function pointAt(net: CrackNet, m: number, d: number, out: number[]): void {
  const start = net.cracks[m * 2]
  const count = net.cracks[m * 2 + 1]
  const p = net.pts
  for (let i = start + 1; i < start + count; i++) {
    if (p[i * 3 + 2] < d) continue
    const pd = p[i * 3 - 1]
    const k = (d - pd) / Math.max(1e-6, p[i * 3 + 2] - pd)
    out.push(p[i * 3 - 3] + (p[i * 3] - p[i * 3 - 3]) * k, p[i * 3 - 2] + (p[i * 3 + 1] - p[i * 3 - 2]) * k)
    return
  }
  out.push(p[(start + count - 1) * 3], p[(start + count - 1) * 3 + 1])
}

/** Pontos da principal `m` entre as distâncias a e b (sem as pontas). */
function between(net: CrackNet, m: number, a: number, b: number, out: number[], reverse: boolean): void {
  const start = net.cracks[m * 2]
  const count = net.cracks[m * 2 + 1]
  const tmp: number[] = []
  for (let i = start; i < start + count; i++) {
    const d = net.pts[i * 3 + 2]
    if (d > a && d < b) tmp.push(net.pts[i * 3], net.pts[i * 3 + 1])
  }
  if (reverse) for (let i = tmp.length - 2; i >= 0; i -= 2) out.push(tmp[i], tmp[i + 1])
  else out.push(...tmp)
}

function cellOf(pts: number[], ring: number, r: () => number, delay: number): Cell {
  let cx = 0
  let cy = 0
  for (let i = 0; i < pts.length; i += 2) {
    cx += pts[i]
    cy += pts[i + 1]
  }
  const n = pts.length / 2
  return { pts: Float32Array.from(pts), cx: cx / n, cy: cy / n, ring, delay, spin: (r() - 0.5) * 2.4 }
}

/** Meio tremido do trecho de anel entre as principais m e n (vidro não racha em arco liso). */
function ringMid(net: CrackNet, m: number, n: number, d: number, r: () => number, out: number[]): void {
  const a: number[] = []
  pointAt(net, m, d, a)
  pointAt(net, n, d, a)
  const ox = net.pts[0]
  const oy = net.pts[1]
  const mx = (a[0] + a[2]) / 2
  const my = (a[1] + a[3]) / 2
  const k = 1 + (r() - 0.5) * 0.3
  out.push(ox + (mx - ox) * k, oy + (my - oy) * k)
}

export function ringCells(
  net: CrackNet,
  r1: number,
  r2: number,
  r: () => number
): { cells: Cell[]; hole: number[]; core: number[] } {
  const cells: Cell[] = []
  const hole: number[] = []
  const core: number[] = []
  const M = net.mains
  const ox = net.pts[0]
  const oy = net.pts[1]
  for (let m = 0; m < M; m++) {
    const n = (m + 1) % M
    const m1: number[] = []
    const m2: number[] = []
    ringMid(net, m, n, r1, r, m1)
    ringMid(net, m, n, r2, r, m2)
    const inner: number[] = [ox, oy]
    between(net, m, 0, r1, inner, false)
    pointAt(net, m, r1, inner)
    inner.push(...m1)
    pointAt(net, n, r1, inner)
    between(net, n, 0, r1, inner, true)
    cells.push(cellOf(inner, 0, r, m * 12))
    const mid: number[] = []
    pointAt(net, m, r1, mid)
    between(net, m, r1, r2, mid, false)
    pointAt(net, m, r2, mid)
    mid.push(...m2)
    pointAt(net, n, r2, mid)
    between(net, n, r1, r2, mid, true)
    pointAt(net, n, r1, mid)
    mid.push(...m1)
    cells.push(cellOf(mid, 1, r, 70 + ((m * 37) % 90)))
    pointAt(net, m, r2, hole)
    hole.push(...m2)
    pointAt(net, m, r1, core)
    core.push(...m1)
  }
  return { cells, hole, core }
}

/** Traça só os trechos de anel ligados em `on` (o resto racha só quando os cacos soltam). */
export function traceRing(ctx: CanvasRenderingContext2D, ring: Float32Array, on: Uint8Array, base: number): void {
  const n = ring.length / 4
  for (let m = 0; m < n; m++) {
    if (!on[base + m]) continue
    const k = m * 4
    const e = ((m + 1) % n) * 4
    ctx.moveTo(ring[k], ring[k + 1])
    ctx.lineTo(ring[k + 2], ring[k + 3])
    ctx.lineTo(ring[e], ring[e + 1])
  }
}

