/**
 * Rede de fendas do chão do marco 50 (montada uma vez, sem canvas): fendas
 * principais tortas que saem de um ponto e passam da borda da tela, com
 * galhos. Cada ponto guarda a distância percorrida desde a origem, para a
 * fenda "correr" com o tempo. Também serve para as rachaduras do vidro.
 */

export interface CrackNet {
  /** Pontos em trincas: x, y, distância desde a origem. */
  pts: Float32Array
  /** Fendas em pares: índice do primeiro ponto e quantos pontos. */
  cracks: Int32Array
  /** Quantas das primeiras fendas são principais (ordenadas pelo ângulo). */
  mains: number
  /** Maior distância (a ponta mais longe). */
  far: number
}

export interface CrackSpec {
  ox: number
  oy: number
  /** Fendas principais e galhos por principal. */
  mains: number
  branches: number
  /** Até onde as principais vão (px) e o passo de cada trecho. */
  reach: number
  step: number
  /** Quanto a direção treme a cada trecho (rad). */
  wobble: number
}

/** Uma fenda a partir de (x, y) na direção `a`, até `len` de comprimento. */
function walk(
  out: number[],
  x: number,
  y: number,
  d0: number,
  a: number,
  len: number,
  spec: CrackSpec,
  r: () => number
): void {
  let d = 0
  let dir = a
  // Cada fenda curva para um lado (nada de raios retos de roda).
  const curl = (r() - 0.5) * 1.4
  out.push(x, y, d0)
  while (d < len) {
    const s = spec.step * (0.6 + r() * 0.8)
    dir += (r() - 0.5) * spec.wobble
    // Puxa de volta para a direção geral, que vai curvando (não enrola).
    dir += (a + curl * (d / spec.reach) - dir) * 0.35
    x += Math.cos(dir) * s
    y += Math.sin(dir) * s
    d += s
    out.push(x, y, d0 + d)
  }
}

/** Ângulos das principais: espalhados, com folgas diferentes (nada de roda). */
function mainAngles(n: number, r: () => number): number[] {
  const base = r() * Math.PI * 2
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(base + ((i + (r() - 0.5) * 0.55) / n) * Math.PI * 2)
  return out.sort((a, b) => a - b)
}

export function makeCrackNet(spec: CrackSpec, r: () => number): CrackNet {
  const pts: number[] = []
  const cracks: number[] = []
  const add = (fn: () => void): void => {
    const start = pts.length / 3
    fn()
    cracks.push(start, pts.length / 3 - start)
  }
  const angles = mainAngles(spec.mains, r)
  for (const a of angles) {
    add(() => walk(pts, spec.ox, spec.oy, 0, a, spec.reach * (1.15 + r() * 0.2), spec, r))
  }
  for (let m = 0; m < spec.mains; m++) {
    const start = cracks[m * 2]
    const count = cracks[m * 2 + 1]
    const nb = spec.branches + Math.floor(r() * 2)
    for (let b = 0; b < nb; b++) {
      const k = start + Math.floor((0.2 + r() * 0.6) * count)
      const side = r() < 0.5 ? -1 : 1
      const a = angles[m] + side * (0.5 + r() * 0.6)
      add(() =>
        walk(pts, pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2], a, spec.reach * (0.12 + r() * 0.25), spec, r)
      )
    }
  }
  let far = 0
  for (let i = 2; i < pts.length; i += 3) far = Math.max(far, pts[i])
  return { pts: Float32Array.from(pts), cracks: Int32Array.from(cracks), mains: spec.mains, far }
}

/**
 * Traça (sem pintar) os trechos da fenda `c` entre as distâncias `from` e
 * `front` (o último trecho entra pela metade).
 */
export function traceCrack(
  ctx: CanvasRenderingContext2D,
  net: CrackNet,
  c: number,
  front: number,
  from = 0
): void {
  const start = net.cracks[c * 2]
  const count = net.cracks[c * 2 + 1]
  const p = net.pts
  let open = false
  for (let i = start + 1; i < start + count; i++) {
    const pd = p[i * 3 - 1]
    const d = p[i * 3 + 2]
    if (pd >= front) break
    if (d < from) continue
    if (!open) ctx.moveTo(p[i * 3 - 3], p[i * 3 - 2])
    open = true
    const k = d <= front ? 1 : (front - pd) / (d - pd)
    ctx.lineTo(p[i * 3 - 3] + (p[i * 3] - p[i * 3 - 3]) * k, p[i * 3 - 2] + (p[i * 3 + 1] - p[i * 3 - 2]) * k)
  }
}

/** Traça todas as fendas entre as distâncias `from` e `front`. */
export function traceNet(ctx: CanvasRenderingContext2D, net: CrackNet, front: number, from = 0): void {
  ctx.beginPath()
  for (let c = 0; c < net.cracks.length / 2; c++) traceCrack(ctx, net, c, front, from)
}

/**
 * Traça a laje entre a principal `m` e a seguinte (fecha pela ponta de fora,
 * que fica além da borda da tela).
 */
export function traceSlab(ctx: CanvasRenderingContext2D, net: CrackNet, m: number): void {
  const p = net.pts
  const a0 = net.cracks[m * 2]
  const an = net.cracks[m * 2 + 1]
  const n = (m + 1) % net.mains
  const b0 = net.cracks[n * 2]
  const bn = net.cracks[n * 2 + 1]
  ctx.beginPath()
  ctx.moveTo(p[a0 * 3], p[a0 * 3 + 1])
  for (let i = a0 + 1; i < a0 + an; i++) ctx.lineTo(p[i * 3], p[i * 3 + 1])
  // Fecha bem longe, na direção do meio das duas pontas (cobre os cantos da tela).
  const ox = p[a0 * 3]
  const oy = p[a0 * 3 + 1]
  const ea = (a0 + an - 1) * 3
  const eb = (b0 + bn - 1) * 3
  const mx = p[ea] + p[eb] - 2 * ox
  const my = p[ea + 1] + p[eb + 1] - 2 * oy
  const k = (3 * net.far) / Math.max(1, Math.hypot(mx, my))
  ctx.lineTo(ox + mx * k, oy + my * k)
  for (let i = b0 + bn - 1; i >= b0; i--) ctx.lineTo(p[i * 3], p[i * 3 + 1])
  ctx.closePath()
}
