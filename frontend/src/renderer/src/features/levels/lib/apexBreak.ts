import { bakeRows, type ApexBakery } from './apexBake'
import { SPECTRUM } from './apexPalette'
import { glowAt, makePiece, type Piece } from './apexPaint'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { burnAt, COLLAPSE_MS, COLLAPSE_TO, CRACK_FROM, crackAt, facetAt, pointAt } from './apexTimeline'
import { fbm, makeNoise, smooth } from './genesisNoise'
import { clamp01, easeIn, prog, rng } from './sceneKit'

/**
 * A imagem cedendo na convergência, dos jeitos que os marcos ensinaram, tudo
 * ao mesmo tempo: racha como vidro (rachaduras em árvore saindo de três
 * pontos), parte em facetas (triângulos que deslizam e refratam) e queima nas
 * bordas (moldura de papel carbonizado com a borda em brasa avançando). Depois
 * o colapso: tudo some num ponto dourado que bate uma vez.
 */

export interface Break {
  /** Rachaduras: [n, ordem, x0, y0, x1, y1…] em sequência. */
  cracks: Float32Array
  /** Facetas: triângulos [x0, y0, x1, y1, x2, y2]. */
  facets: Float32Array
  burn: Piece
  /** Cacos de vidro voando dos pontos de impacto: [x, y, ângulo, velocidade, giro, tamanho]. */
  chips: Float32Array
}

function crackTree(r: () => number, st: ApexStage, out: number[], origins: number[]): void {
  for (let s = 0; s < 3; s++) {
    const ox = st.cx + (r() - 0.5) * st.w * 0.6
    const oy = st.cy + (r() - 0.5) * st.h * 0.5
    origins.push(ox, oy)
    const arms = 6 + Math.floor(r() * 3)
    for (let k = 0; k < arms; k++) {
      let a = (k / arms) * Math.PI * 2 + r() * 0.6
      let x = ox
      let y = oy
      const n = 5 + Math.floor(r() * 6)
      out.push(n + 1, s * 0.18 + r() * 0.12, x, y)
      for (let i = 0; i < n; i++) {
        // Vidro racha em retas que quebram de leve, não em fios ondulados.
        a += (r() - 0.5) * 0.32
        const len = st.min * (0.04 + r() * 0.07)
        x += Math.cos(a) * len
        y += Math.sin(a) * len
        out.push(x, y)
      }
    }
  }
}

function facetGrid(r: () => number, st: ApexStage): Float32Array {
  const cols = st.w > st.h ? 5 : 3
  const rows = st.w > st.h ? 3 : 5
  const p: number[] = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows
      const jx = edge ? 0 : (r() - 0.5) * 0.6
      const jy = edge ? 0 : (r() - 0.5) * 0.6
      p.push(((i + jx) / cols) * st.w, ((j + jy) / rows) * st.h)
    }
  }
  const at = (i: number, j: number): number => (j * (cols + 1) + i) * 2
  const tri: number[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = at(i, j)
      const b = at(i + 1, j)
      const c = at(i, j + 1)
      const d = at(i + 1, j + 1)
      const flip = (i + j) % 2 === 0
      const quad = flip ? [a, b, d, a, d, c] : [a, b, c, b, d, c]
      for (const q of quad) tri.push(p[q], p[q + 1])
    }
  }
  return new Float32Array(tri)
}

/** Moldura queimada: carvão nas bordas, brasa na frente do fogo, nada no meio. */
function bakeBurn(bakery: ApexBakery, p: Piece, seed: number): void {
  const tex = p.tex
  if (!tex) return
  const n = makeNoise(rng(seed))
  const W = tex.w
  const H = tex.h
  const half = Math.min(W, H) / 2
  bakeRows(bakery, CRACK_FROM - 400, tex, 24, (y, d) => {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, W - 1 - x, y, H - 1 - y) / half
      const v = edge + (fbm(n, (x / W) * 6, (y / H) * 6, 4) - 0.5) * 0.5
      const char = 1 - smooth(0.12, 0.15, v)
      // Brasa em pedaços (não uma linha contínua): ruído fino corta a borda.
      const grain = fbm(n, (x / W) * 26 + 9, (y / H) * 26, 2)
      const ember = smooth(0.1, 0.145, v) * (1 - smooth(0.145, 0.2, v)) * Math.min(1, grain * 1.6)
      const i = (y * W + x) * 4
      d[i] = 10 + 245 * ember
      d[i + 1] = 4 + 150 * ember * ember
      d[i + 2] = 2 + 40 * ember ** 3
      d[i + 3] = 255 * clamp01(char + ember * 0.9)
    }
  })
}

export function makeBreak(st: ApexStage, bakery: ApexBakery, r: () => number, chips: number): Break {
  const cracks: number[] = []
  const origins: number[] = []
  crackTree(r, st, cracks, origins)
  const c = new Float32Array(chips * 6)
  for (let i = 0; i < chips; i++) {
    const o = (i % 3) * 2
    c.set([origins[o], origins[o + 1], r() * Math.PI * 2, 0.15 + r() * 0.35, (r() - 0.5) * 0.02, 0.5 + r()], i * 6)
  }
  const burn = makePiece(st.w, st.h, 520)
  bakeBurn(bakery, burn, Math.floor(r() * 1e9))
  return { cracks: new Float32Array(cracks), facets: facetGrid(r, st), burn, chips: c }
}

function drawCracks(ctx: CanvasRenderingContext2D, st: ApexStage, c: Float32Array, k: number): void {
  if (k <= 0) return
  ctx.lineJoin = 'round'
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over'
    ctx.strokeStyle = pass ? '#f5f3ff' : '#000000'
    ctx.lineWidth = st.unit * (pass ? 1.4 : 3.2)
    ctx.globalAlpha = pass ? 0.9 : 0.45
    ctx.beginPath()
    for (let i = 0; i < c.length; ) {
      const n = c[i]
      const show = Math.floor(n * clamp01((k - c[i + 1]) * 2.2))
      for (let p = 0; p < show; p++) {
        const x = c[i + 2 + p * 2] + (pass ? 0 : 1)
        const y = c[i + 3 + p * 2] + (pass ? 0 : 1)
        if (p === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      i += 2 + n * 2
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function triangle(ctx: CanvasRenderingContext2D, f: Float32Array, i: number): void {
  ctx.beginPath()
  ctx.moveTo(f[i], f[i + 1])
  ctx.lineTo(f[i + 2], f[i + 3])
  ctx.lineTo(f[i + 4], f[i + 5])
  ctx.closePath()
}

/** Facetas: algumas deslizam (cópia da própria imagem recortada), todas refratam e brilham na aresta. */
function drawFacets(ctx: CanvasRenderingContext2D, st: ApexStage, f: Float32Array, k: number, t: number): void {
  if (k <= 0) return
  const canvas = ctx.canvas as HTMLCanvasElement | undefined
  for (let i = 0, n = 0; i < f.length; i += 6, n++) {
    if (canvas && n % 4 === 1) {
      ctx.save()
      triangle(ctx, f, i)
      ctx.clip()
      const dx = Math.sin(n * 1.7 + t * 0.004) * st.min * 0.025 * k
      const dy = Math.cos(n * 2.3) * st.min * 0.02 * k
      ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, dx, dy, st.w, st.h)
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = SPECTRUM[n % SPECTRUM.length]
    ctx.globalAlpha = k * (0.04 + 0.05 * ((n * 5) % 3))
    triangle(ctx, f, i)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = st.unit * 1.2
    ctx.globalAlpha = k * 0.55
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = 1
}

function drawBurn(ctx: CanvasRenderingContext2D, st: ApexStage, p: Piece, k: number, t: number): void {
  if (k <= 0 || !p.tex) return
  const s = 1 + (1 - k) * 0.3 + Math.sin(t * 0.03) * 0.004
  ctx.save()
  ctx.translate(st.w / 2, st.h / 2)
  ctx.scale(s, s)
  ctx.globalAlpha = Math.min(1, k * 2.5)
  ctx.drawImage(p.tex.canvas, -st.w / 2, -st.h / 2, st.w, st.h)
  ctx.restore()
  ctx.globalAlpha = 1
}

/** Cacos triangulares voando dos pontos de impacto, girando e refletindo o arco-íris. */
function drawChips(ctx: CanvasRenderingContext2D, st: ApexStage, c: Float32Array, t: number): void {
  const lt = t - CRACK_FROM
  const on = crackAt(t)
  if (lt <= 0 || on <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0, n = 0; i < c.length; i += 6, n++) {
    const d = c[i + 3] * lt * (st.min / 1000)
    const s = st.min * 0.014 * c[i + 5]
    ctx.save()
    ctx.translate(c[i] + Math.cos(c[i + 2]) * d, c[i + 1] + Math.sin(c[i + 2]) * d)
    ctx.rotate(c[i + 4] * lt)
    ctx.fillStyle = n % 2 ? '#ffffff' : SPECTRUM[n % SPECTRUM.length]
    ctx.globalAlpha = on * (0.5 + 0.5 * Math.sin(lt * 0.03 + n))
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.lineTo(s * 0.8, s * 0.7)
    ctx.lineTo(-s * 0.6, s * 0.4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** As três formas de ceder, por cima da convergência. */
export function drawBreak(ctx: CanvasRenderingContext2D, st: ApexStage, b: Break, t: number): void {
  if (t < CRACK_FROM || t >= COLLAPSE_TO) return
  drawFacets(ctx, st, b.facets, facetAt(t), t)
  drawCracks(ctx, st, b.cracks, crackAt(t))
  drawChips(ctx, st, b.chips, t)
  drawBurn(ctx, st, b.burn, burnAt(t), t)
}

/** O colapso e o silêncio: a implosão dourada e o ponto que bate uma vez. */
export function drawPoint(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  gold: Piece,
  shell: Piece,
  t: number
): void {
  const implode = prog(t, COLLAPSE_MS - 30, COLLAPSE_TO + 40)
  ctx.globalCompositeOperation = 'lighter'
  if (implode > 0 && implode < 1) {
    drawShell(ctx, shell, st.cx, st.cy, st.reach * (1 - easeIn(implode)), t * 0.01, 1 - implode * 0.3)
  }
  const p = pointAt(t)
  if (p > 0) {
    glowAt(ctx, gold, st.cx, st.cy, st.min * 0.06 * (0.5 + p), Math.min(1, p))
    ctx.save()
    ctx.translate(st.cx, st.cy)
    ctx.scale(10, 0.14)
    glowAt(ctx, gold, 0, 0, st.min * 0.04, Math.min(1, p) * 0.8)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
}
