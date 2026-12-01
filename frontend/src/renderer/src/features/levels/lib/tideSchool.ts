import { drawGlow, easeOut, prog } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'
import { burstAt, CALM_FROM, crownAt, EYE_AT, TIDE_IMPACT_MS } from './tideTimeline'

/**
 * Vida no fundo do mar do marco 40: o cardume luminoso que entra em espiral
 * e rodopia em volta do número (os de trás menores e apagados, os da frente
 * passam na frente dele) e as bolhas subindo. Cada peixe e cada bolha é uma
 * partícula do orçamento.
 */

const SCHOOL_FROM = 1540
const FISH_GLOW = '#5eead4'
const TAU = Math.PI * 2

export interface Fish {
  /** Lugar do peixe na coroa (ângulo igualmente espaçado). */
  slot: number
  a0: number
  ring: number
  speed: number
  size: number
  at: number
  bob: number
}

export interface Bubble {
  x: number
  y0: number
  v: number
  size: number
  at: number
  wob: number
}

export function makeSchool(n: number, r: () => number, unit: number): Fish[] {
  return Array.from({ length: n }, (_, i) => ({
    slot: (i / Math.max(1, n)) * TAU,
    a0: (i / Math.max(1, n)) * TAU + r() * 0.5,
    ring: 0.78 + r() * 0.4,
    speed: 0.0021 + r() * 0.0008,
    size: (20 + r() * 14) * unit,
    at: SCHOOL_FROM + r() * 260,
    bob: r() * 6
  }))
}

export function makeBubbles(st: TideStage, n: number, r: () => number): Bubble[] {
  return Array.from({ length: n }, (_, i) => {
    const fromNumber = i % 3 === 0
    return {
      x: fromNumber ? st.cx + (r() - 0.5) * st.fontPx * 1.2 : r() * st.w,
      y0: fromNumber ? st.ny + st.fontPx * 0.45 : st.h + 10 + r() * st.h * 0.15,
      v: (0.1 + r() * 0.22) * st.unit,
      size: (3 + r() * 7) * st.unit,
      at: TIDE_IMPACT_MS + r() * 1600,
      wob: r() * 6
    }
  })
}

/** Ângulo na órbita: gira rápido no redemoinho e desacelera na calmaria. */
function orbitAngle(f: Fish, t: number): number {
  const lt = Math.max(0, t - SCHOOL_FROM)
  return f.a0 + f.speed * (lt - 0.45 * Math.max(0, lt - (CALM_FROM - SCHOOL_FROM)))
}

/** Diferença de ângulo no intervalo (−π, π]. */
const wrap = (a: number): number => a - TAU * Math.round(a / TAU)

/** Na coroa, cada peixe vai para o seu lugar, e a roda gira devagar junto. */
export function fishAngle(f: Fish, t: number): number {
  const orbit = orbitAngle(f, t)
  const crown = crownAt(t)
  if (crown <= 0) return orbit
  const even = f.slot + (t - EYE_AT) * 0.0011
  return orbit + crown * wrap(even - orbit)
}

/**
 * Desenha os peixes de trás (`front` falso, antes do número) ou os da frente
 * (depois dele). Entram de longe em espiral e fecham a roda.
 */
export function drawSchool(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  fish: Fish[],
  sprite: Sprite,
  t: number,
  fade: number,
  front: boolean
): void {
  const open = 0.14 * prog(t, CALM_FROM, CALM_FROM + 900)
  for (const f of fish) {
    if (t < f.at) continue
    const a = fishAngle(f, t)
    const sin = Math.sin(a)
    if (sin > 0 !== front) continue
    const cos = Math.cos(a)
    const enter = easeOut(prog(t, f.at, f.at + 750))
    const crown = crownAt(t)
    const ring = f.ring + (1 - f.ring) * crown
    const spread = ring * (1 + (1 - enter) * 1.6 + open + 1.5 * burstAt(t))
    const rx = st.ringX * spread
    const ry = st.ringY * spread
    const x = st.cx + cos * rx
    const bob = Math.sin(t * 0.004 + f.bob) * 6 * st.unit
    const y = st.ny + sin * ry + bob
    const near = 0.8 + 0.35 * (sin + 1) * 0.5
    const alpha = fade * prog(t, f.at, f.at + 200) * (front ? 1 : 0.65)
    drawTrail(ctx, st, rx, ry, bob, a, f.size * near, alpha)
    drawGlow(ctx, FISH_GLOW, x, y, f.size * near * 1.3, alpha * 0.45)
    stamp(ctx, sprite, x, y, Math.atan2(cos * ry, -sin * rx), f.size * near, alpha)
  }
}

/** Rastro de luz atrás do peixe, no arco da órbita (o redemoinho aparece). */
function drawTrail(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  rx: number,
  ry: number,
  bob: number,
  a: number,
  size: number,
  alpha: number
): void {
  if (alpha <= 0.01) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.32 * alpha
  ctx.strokeStyle = FISH_GLOW
  ctx.lineWidth = size * 0.16
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.ellipse(st.cx, st.ny + bob, rx, ry, 0, a - 0.55, a - 0.05)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawBubbles(
  ctx: CanvasRenderingContext2D,
  bubbles: Bubble[],
  sprite: Sprite,
  t: number,
  fade: number
): void {
  for (const b of bubbles) {
    const lt = t - b.at
    if (lt <= 0) continue
    const y = b.y0 - b.v * lt
    if (y < -20) continue
    const x = b.x + Math.sin(b.wob + lt * 0.006) * 8
    stamp(ctx, sprite, x, y, 0, b.size, 0.85 * fade * prog(lt, 0, 150))
  }
}
