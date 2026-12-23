// Neve caindo em três planos (longe, meio, perto) e estrelas piscando no céu.

import { between, type CenaCtx, type Rand } from './types'

interface Flake {
  x: number
  y: number
  r: number
  fall: number
  sway: number
  phase: number
}

export interface Snow {
  w: number
  h: number
  time: number
  layers: { flakes: Flake[]; alpha: number }[]
}

const LAYERS = [
  { share: 0.55, r: [0.7, 1.3], fall: [16, 28], alpha: 0.45 },
  { share: 0.32, r: [1.3, 2.2], fall: [30, 48], alpha: 0.65 },
  { share: 0.13, r: [2.4, 3.8], fall: [54, 82], alpha: 0.8 }
] as const

/** Um floco a cada tantos px²: 1280x800 dá uns 170. */
const AREA_PER_FLAKE = 6000

export function createSnow(w: number, h: number, rand: Rand): Snow {
  const total = Math.min(260, Math.round((w * h) / AREA_PER_FLAKE))
  return {
    w,
    h,
    time: 0,
    layers: LAYERS.map((l) => ({
      alpha: l.alpha,
      flakes: Array.from({ length: Math.round(total * l.share) }, () => ({
        x: rand() * w,
        y: rand() * h,
        r: between(l.r[0], l.r[1], rand()),
        fall: between(l.fall[0], l.fall[1], rand()),
        sway: between(6, 22, rand()),
        phase: rand() * Math.PI * 2
      }))
    }))
  }
}

export function stepSnow(s: Snow, dt: number): void {
  s.time += dt
  for (const layer of s.layers) {
    for (const f of layer.flakes) {
      f.y += f.fall * dt
      f.x += Math.cos(s.time * 0.8 + f.phase) * f.sway * dt
      if (f.y > s.h + 5) f.y = -5
      if (f.x < -5) f.x = s.w + 5
      else if (f.x > s.w + 5) f.x = -5
    }
  }
}

export function drawSnow(ctx: CenaCtx, s: Snow): void {
  ctx.fillStyle = '#ffffff'
  for (const layer of s.layers) {
    ctx.globalAlpha = layer.alpha
    ctx.beginPath()
    for (const f of layer.flakes) {
      ctx.moveTo(f.x + f.r, f.y)
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

export interface Stars {
  time: number
  /** Quatro turmas, cada uma piscando no seu ritmo. */
  groups: { x: number; y: number; r: number }[][]
}

/** Estrelas só na parte de cima (`floor`, fração da altura). */
export function createStars(w: number, h: number, floor: number, rand: Rand): Stars {
  const count = Math.min(120, Math.round((w * h) / 12_000))
  const groups: Stars['groups'] = [[], [], [], []]
  for (let i = 0; i < count; i++) {
    groups[i % 4].push({
      x: rand() * w,
      y: rand() ** 1.3 * h * floor,
      r: between(0.6, 1.5, rand())
    })
  }
  return { time: 0, groups }
}

export function drawStars(ctx: CenaCtx, s: Stars): void {
  ctx.fillStyle = '#dfeeff'
  s.groups.forEach((group, i) => {
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(s.time * (0.9 + i * 0.37) + i * 1.7)
    ctx.beginPath()
    for (const star of group) {
      ctx.moveTo(star.x + star.r, star.y)
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2)
    }
    ctx.fill()
  })
  ctx.globalAlpha = 1
}
