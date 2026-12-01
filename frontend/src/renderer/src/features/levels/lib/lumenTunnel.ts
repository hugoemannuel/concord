import { hexA, window4 } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import { SPECTRUM } from './lumenRefraction'
import { NOVA_AT, speedAt, travelAt, tunnelAt, TUNNEL_FROM } from './lumenTimeline'

/**
 * O túnel do marco 70: a nave de uma catedral de cristal. Um arco ogival
 * facetado (com vitrais em ordem de arco-íris, espelhados) é pré-desenhado
 * uma vez e carimbado em perspectiva, do fundo para a frente; riscos de
 * velocidade saem do ponto de fuga.
 */

const VISIBLE = 7
const STREAKS = 60
const ARCH_RES = 0.5

export interface Tunnel {
  arch: Sprite
  /** Escurece as bordas do caleidoscópio no voo: os arcos aparecem, o fundo do túnel brilha. */
  vignette: CanvasGradient
  ang: Float32Array
  phase: Float32Array
  rate: Float32Array
  rMin: number
  rMax: number
}

/**
 * Pontos de uma borda do arco ogival (`inset` para dentro), do pé esquerdo ao
 * direito: pilar reto até o arranque e dois arcos de círculo que se
 * encontram na ponta (centro de cada um do lado oposto, raio 1,6 × meia largura).
 */
function archRim(aw: number, spring: number, foot: number, inset: number): number[] {
  const rho = aw * 1.6
  const rad = rho - inset
  const top = Math.acos((rho - aw) / rad)
  const steps = 9
  const right: number[] = [aw - inset, foot, aw - inset, spring]
  for (let i = 1; i <= steps; i++) {
    const a = (top * i) / steps
    right.push(aw - rho + rad * Math.cos(a), spring - rad * Math.sin(a))
  }
  const out: number[] = []
  for (let i = right.length - 2; i >= 0; i -= 2) out.push(-right[i], right[i + 1])
  for (let i = 0; i < right.length; i += 2) out.push(right[i], right[i + 1])
  return out
}

/** Altura da ponta acima do arranque. */
const apexRise = (aw: number): number => aw * 1.6 * Math.sin(Math.acos(0.6 / 1.6))

/** Faixas do chanfro, de fora para dentro: cada uma com dois tons (as metades do losango). */
const BEVEL = [
  ['rgba(255,255,255,.95)', 'rgba(224,250,255,.9)'],
  ['rgba(165,243,252,.9)', 'rgba(103,232,249,.85)'],
  ['rgba(14,116,144,.92)', 'rgba(21,94,117,.92)'],
  ['rgba(6,47,62,.95)', 'rgba(8,64,82,.95)']
]

function quad(
  g: CanvasRenderingContext2D,
  a: number[],
  b: number[],
  o: number,
  q: number,
  c1: string,
  c2: string
): void {
  g.beginPath()
  g.moveTo(a[o], a[o + 1])
  g.lineTo(a[q], a[q + 1])
  g.lineTo(b[q], b[q + 1])
  g.closePath()
  g.fillStyle = c1
  g.fill()
  g.beginPath()
  g.moveTo(a[o], a[o + 1])
  g.lineTo(b[q], b[q + 1])
  g.lineTo(b[o], b[o + 1])
  g.closePath()
  g.fillStyle = c2
  g.fill()
}

function paintArch(g: CanvasRenderingContext2D, aw: number, spring: number, foot: number): void {
  const T = aw * 0.1
  const rims = [0, 0.22, 0.5, 0.78, 1].map((k) => archRim(aw, spring, foot, T * k))
  const n = rims[0].length / 2
  const half = Math.floor(n / 2)
  // Halo de luz em volta do arco.
  rimLine(g, rims[2], half, 'rgba(103,232,249,.07)', T * 3.2)
  rimLine(g, rims[2], half, 'rgba(103,232,249,.12)', T * 1.8)
  g.lineJoin = 'round'
  for (let i = 0; i < n - 1; i++) {
    if (i === half - 1) continue // pé esquerdo com pé direito: o chão fica aberto
    for (let band = 0; band < 4; band++) {
      const tone = BEVEL[band]
      const flip = (i + band) % 2
      quad(g, rims[band], rims[band + 1], i * 2, (i + 1) * 2, tone[flip], tone[1 - flip])
    }
  }
  // Vitrais: pedras de cor no meio do chanfro, em ordem do pé até a ponta, espelhadas.
  for (let i = 1; i < half - 1; i++) {
    const c = SPECTRUM[Math.floor(((i - 1) / (half - 2)) * SPECTRUM.length) % SPECTRUM.length]
    for (const k of [i, n - 1 - i]) {
      const x = rims[2][k * 2]
      const y = rims[2][k * 2 + 1]
      g.fillStyle = hexA(c, 0.3)
      g.beginPath()
      g.arc(x, y, T * 0.6, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = hexA(c, 1)
      g.beginPath()
      g.moveTo(x, y - T * 0.5)
      g.lineTo(x + T * 0.34, y)
      g.lineTo(x, y + T * 0.5)
      g.lineTo(x - T * 0.34, y)
      g.closePath()
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,.9)'
      g.lineWidth = T * 0.05
      g.stroke()
    }
  }
  rimLine(g, rims[4], half, 'rgba(103,232,249,.35)', T * 0.3)
  rimLine(g, rims[4], half, 'rgba(255,255,255,.95)', T * 0.1)
  rimLine(g, rims[0], half, 'rgba(207,250,254,.9)', T * 0.06)
}

function rimLine(
  g: CanvasRenderingContext2D,
  rim: number[],
  half: number,
  color: string,
  lw: number
): void {
  g.beginPath()
  for (let i = 0; i < rim.length / 2; i++) {
    if (i === 0 || i === half) g.moveTo(rim[i * 2], rim[i * 2 + 1])
    else g.lineTo(rim[i * 2], rim[i * 2 + 1])
  }
  g.strokeStyle = color
  g.lineWidth = lw
  g.stroke()
}

export function makeTunnel(st: LumenStage, r: () => number, c0: CanvasRenderingContext2D): Tunnel {
  const aw = Math.max(st.w * 0.5, st.h * 0.36)
  const spring = -st.ny * 0.15
  const apex = spring - apexRise(aw)
  const foot = (st.h - st.ny) * 1.1
  // Folga de 2,2 × a espessura em volta: o halo não pode bater na borda da peça.
  const T = aw * 0.1 * 2.2
  const arch = makeSprite(-aw - T, apex - T, (aw + T) * 2, foot - apex + T, ARCH_RES, (g) =>
    paintArch(g, aw, spring, foot)
  )
  const make = (f: () => number): Float32Array => Float32Array.from({ length: STREAKS }, f)
  const vignette = c0.createRadialGradient(st.cx, st.ny, st.reach * 0.12, st.cx, st.ny, st.reach)
  vignette.addColorStop(0, 'rgba(2,8,22,0)')
  vignette.addColorStop(0.55, 'rgba(2,8,22,.6)')
  vignette.addColorStop(1, 'rgba(2,6,16,.88)')
  return {
    arch,
    vignette,
    ang: make(() => r() * Math.PI * 2),
    phase: make(() => r()),
    rate: make(() => 0.6 + r() * 0.8),
    rMin: 20 * st.unit,
    rMax: st.reach * 1.2
  }
}

/** Rolagem da câmera no voo. */
export const rollAt = (t: number): number => 0.22 * Math.sin((t - TUNNEL_FROM) * 0.0019)

export function drawVignette(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  tn: Tunnel,
  t: number
): void {
  const a = 0.85 * window4(t, TUNNEL_FROM, TUNNEL_FROM + 300, NOVA_AT - 100, NOVA_AT + 200)
  if (a <= 0) return
  ctx.globalAlpha = a
  ctx.fillStyle = tn.vignette
  ctx.fillRect(-40, -40, st.w + 80, st.h + 80)
  ctx.globalAlpha = 1
}

export function drawArches(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  tn: Tunnel,
  t: number
): void {
  const on = tunnelAt(t)
  if (on <= 0) return
  const frac = travelAt(t) % 1
  const roll = rollAt(t)
  for (let i = VISIBLE - 1; i >= 0; i--) {
    const d = i + 1 - frac
    const scale = 1.1 / d ** 1.15
    if (scale > 3.2) continue
    const fog = (1 - d / VISIBLE) ** 0.8
    const near = 1 - Math.min(1, Math.max(0, (scale - 1.8) / 1.4))
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(roll * (1 + 0.08 * i))
    ctx.scale(scale, scale)
    ctx.globalAlpha = on * fog ** 0.6 * near
    if (tn.arch.canvas) {
      ctx.drawImage(tn.arch.canvas, tn.arch.x, tn.arch.y, tn.arch.w, tn.arch.h)
      // Rastro de velocidade: o arco que passa perto deixa uma cópia logo atrás.
      if (scale > 0.9 && speedAt(t) > 0.3) {
        ctx.scale(0.9, 0.9)
        ctx.globalAlpha *= 0.3 * speedAt(t)
        ctx.drawImage(tn.arch.canvas, tn.arch.x, tn.arch.y, tn.arch.w, tn.arch.h)
      }
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

/** Riscos de velocidade: cada um nasce perto do ponto de fuga e acelera para fora. */
export function drawStreaks(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  tn: Tunnel,
  t: number
): void {
  const v = speedAt(t) * tunnelAt(t)
  if (v <= 0.02) return
  const travel = travelAt(t)
  const span = Math.log(tn.rMax / tn.rMin)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const colors = ['#ffffff', '#a5f3fc', '#c4b5fd']
  for (let c = 0; c < 3; c++) {
    ctx.beginPath()
    for (let i = c; i < tn.ang.length; i += 3) {
      const u = (tn.phase[i] + travel * 0.35 * tn.rate[i]) % 1
      const r0 = tn.rMin * Math.exp(span * u)
      const r1 = r0 * (1 + 0.5 * v * u)
      const ca = Math.cos(tn.ang[i])
      const sa = Math.sin(tn.ang[i])
      ctx.moveTo(st.cx + ca * r0, st.ny + sa * r0)
      ctx.lineTo(st.cx + ca * r1, st.ny + sa * r1)
    }
    ctx.strokeStyle = colors[c]
    ctx.lineWidth = (1 + c * 0.6) * st.unit * (1 + v)
    ctx.globalAlpha = v * (0.75 - c * 0.15)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
