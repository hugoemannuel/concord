import type { CrackNet } from './geodeCracks'

/**
 * Pedaços de uma superfície estilhaçada (marco 50), montados uma vez a partir
 * de uma rede de fendas: as principais saem do ponto do golpe e, em cada
 * fatia entre duas vizinhas, uma fenda torta corta a fatia numa distância
 * diferente das outras (nada de anel em volta do ponto). Dá uma lasca perto
 * do golpe e um caco grande até a borda por fatia. Serve para o vidro da tela
 * e para os estilhaços do monólito.
 */

export interface Cell {
  /** Polígono em pares x, y. */
  pts: Float32Array
  cx: number
  cy: number
  /** 0 = lasca perto do golpe, 1 = caco grande de fora. */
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

/** A fenda que corta a fatia: de A (na principal m) a B (na seguinte), com um dente no meio. */
export interface Chord {
  ax: number
  ay: number
  mx: number
  my: number
  bx: number
  by: number
}

function chordOf(a: number[], b: number[], r: () => number): Chord {
  const k = (r() - 0.5) * 0.5
  return {
    ax: a[0],
    ay: a[1],
    mx: (a[0] + b[0]) / 2 + (b[1] - a[1]) * k,
    my: (a[1] + b[1]) / 2 - (b[0] - a[0]) * k,
    bx: b[0],
    by: b[1]
  }
}

/** Fecha bem longe, na direção do meio das duas pontas (cobre os cantos da tela). */
function farPoint(net: CrackNet, m: number, n: number, out: number[]): void {
  const p = net.pts
  const ox = p[0]
  const oy = p[1]
  const ea = (net.cracks[m * 2] + net.cracks[m * 2 + 1] - 1) * 3
  const eb = (net.cracks[n * 2] + net.cracks[n * 2 + 1] - 1) * 3
  const mx = p[ea] + p[eb] - 2 * ox
  const my = p[ea + 1] + p[eb + 1] - 2 * oy
  const k = (3 * net.far) / Math.max(1, Math.hypot(mx, my))
  out.push(ox + mx * k, oy + my * k)
}

/**
 * Lasca e caco de cada fatia. O corte da fatia fica entre `near` e `far`
 * (distância do golpe), sorteado de cada lado: as fendas não formam anel.
 */
export function wedgeCells(
  net: CrackNet,
  near: number,
  far: number,
  r: () => number
): { cells: Cell[]; chords: Chord[] } {
  const cells: Cell[] = []
  const chords: Chord[] = []
  const M = net.mains
  const ox = net.pts[0]
  const oy = net.pts[1]
  for (let m = 0; m < M; m++) {
    const n = (m + 1) % M
    const da = near + r() * (far - near)
    const db = near + r() * (far - near)
    const a: number[] = []
    const b: number[] = []
    pointAt(net, m, da, a)
    pointAt(net, n, db, b)
    const c = chordOf(a, b, r)
    chords.push(c)
    const inner: number[] = [ox, oy]
    between(net, m, 0, da, inner, false)
    inner.push(c.ax, c.ay, c.mx, c.my, c.bx, c.by)
    between(net, n, 0, db, inner, true)
    cells.push(cellOf(inner, 0, r, m * 10))
    const outer: number[] = [c.ax, c.ay]
    between(net, m, da, Infinity, outer, false)
    farPoint(net, m, n, outer)
    between(net, n, db, Infinity, outer, true)
    outer.push(c.bx, c.by, c.mx, c.my)
    cells.push(cellOf(outer, 1, r, 60 + ((m * 37) % 110)))
  }
  return { cells, chords }
}

/** Traça as fendas que cortam as fatias (sem pintar). */
export function traceChords(ctx: CanvasRenderingContext2D, chords: readonly Chord[]): void {
  for (const c of chords) {
    ctx.moveTo(c.ax, c.ay)
    ctx.lineTo(c.mx, c.my)
    ctx.lineTo(c.bx, c.by)
  }
}
