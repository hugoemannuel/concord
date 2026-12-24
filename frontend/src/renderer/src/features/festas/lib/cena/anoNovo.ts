// A virada: a contagem de 10 a 1 na baía à noite, o céu clareia no zero, uma
// salva de fogos, o ano novo escrito com faíscas e, quando ele cai em chuva
// dourada, o letreiro e a mensagem.

import { createSky, drawSky, launch, resizeSky, stepSky, withAlpha, type Sky } from './fogos'
import { createNumber, drawNumber, NUMBER_ASPECT, stepNumber, type NumberShow } from './numero'
import { createStars, drawStars, type Stars } from './neve'
import {
  cuesBetween,
  launchCue,
  nextIdle,
  randomCue,
  type CenaOptions,
  type Cue,
  type Fase,
  type Roteiro
} from './roteiro'
import { clamp01, type CenaCtx } from './types'

const YEAR_AT = 3
const YEAR_HOLD = 5.4
const TITLE_AT = 9.3
const MESSAGE_AT = 11

const GOLD = ['#ffcf5a', '#ffe9a8'] as const
const VIOLET = ['#c58bff', '#ff8bd8'] as const
const SEA = ['#5fe3ff', '#8dffcf'] as const
const RED = ['#ff6257', '#ffd25a'] as const
const WHITE = ['#ffffff', '#cfe6ff'] as const
const PALETTES = [GOLD, VIOLET, SEA, RED, WHITE]

/** A salva do zero: da ponta para o meio, em duas ondas, e o fecho depois do ano. */
const CUES: readonly Cue[] = [
  ...[0.08, 0.92, 0.24, 0.76, 0.4, 0.6, 0.5].map((x, i) => ({
    at: 0.02 + i * 0.12,
    x,
    y: 0.34 - 0.05 * (i % 3),
    kind: i % 3 === 2 ? ('salgueiro' as const) : ('peonia' as const),
    colors: PALETTES[i % PALETTES.length],
    size: 1
  })),
  ...[0.16, 0.84, 0.32, 0.68, 0.5].map((x, i) => ({
    at: 1 + i * 0.16,
    x,
    y: 0.2 + 0.05 * (i % 2),
    kind: i % 2 === 0 ? ('anel' as const) : ('palmeira' as const),
    colors: PALETTES[(i + 2) % PALETTES.length],
    size: 0.95
  })),
  { at: 5.2, x: 0.09, y: 0.3, kind: 'salgueiro', colors: GOLD, size: 0.8 },
  { at: 5.4, x: 0.91, y: 0.3, kind: 'salgueiro', colors: GOLD, size: 0.8 },
  { at: 6.8, x: 0.1, y: 0.42, kind: 'peonia', colors: SEA, size: 0.7 },
  { at: 7, x: 0.9, y: 0.42, kind: 'peonia', colors: VIOLET, size: 0.7 },
  ...[0.12, 0.88, 0.26, 0.74].map((x, i) => ({
    at: 8.6 + i * 0.2,
    x,
    y: 0.24 + 0.06 * (i % 2),
    kind: 'salgueiro' as const,
    colors: i % 2 === 0 ? GOLD : WHITE,
    size: 1.05
  }))
]

/** O clarão do zero (0 a 1). */
export const flashAt = (t: number): number => (t < 0 ? 0 : (1 - clamp01(t / 0.9)) ** 2)

/** O número da contagem em `t` segundos (negativo antes da virada); null fora dela. */
export function countdownAt(t: number): number | null {
  return t < 0 ? Math.max(1, Math.ceil(-t)) : null
}

/** Centro e altura do "2027" na janela. */
export function yearBox(w: number, h: number): { x: number; y: number; height: number } {
  const height = Math.min(h * 0.3, (w * 0.8) / NUMBER_ASPECT)
  return { x: w / 2, y: h * 0.29, height }
}

export interface AnoNovoOptions extends CenaOptions {
  /** O ano que chega, só com 0, 2 e 7 (outro ano pede o traço do algarismo em numero.ts). */
  year: string
  sea: (w: number, h: number) => Sea
  /** Faíscas em cada algarismo (menos no celular). */
  perDigit?: number
}

/** O clarão acende a paisagem inteira, mais forte no alto e no meio. */
function drawFlash(ctx: CenaCtx, sky: Sky, power: number): void {
  if (power <= 0.01) return
  const { w, h } = sky
  const paint = ctx.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, Math.hypot(w, h) * 0.62)
  paint.addColorStop(0, withAlpha('#fff6da', 0.95 * power))
  paint.addColorStop(1, withAlpha('#ffb44a', 0.4 * power))
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = paint
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
}

/** O mar da ilustração na janela, em px: de left a right, na altura y. */
export interface Sea {
  left: number
  right: number
  y: number
}

/** Cada estouro clareia o mar embaixo dele: uma mancha larga feita de círculos macios. */
function drawSea(ctx: CenaCtx, sky: Sky, sea: Sea): void {
  const r = 0.075 * sky.h
  ctx.globalCompositeOperation = 'lighter'
  for (const g of sky.glows) {
    const left = 1 - g.age / g.life
    for (const step of [-2, -1, 0, 1, 2]) {
      const x = g.x + step * r * 0.8
      if (x < sea.left || x > sea.right) continue
      const paint = ctx.createRadialGradient(x, sea.y, 0, x, sea.y, r)
      paint.addColorStop(0, withAlpha(g.color, (0.2 - 0.06 * Math.abs(step)) * left))
      paint.addColorStop(1, withAlpha(g.color, 0))
      ctx.fillStyle = paint
      ctx.fillRect(x - r, sea.y - r, r * 2, r * 2)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

export function createAnoNovo(o: AnoNovoOptions): Roteiro {
  const { rand } = o
  const sky = createSky(o.w, o.h, o.maxSparks ?? 2600)
  sky.onBurst = o.onBurst
  let stars: Stars = createStars(o.w, o.h, 0.5, rand)
  let year: NumberShow | null = null
  let now = 0
  let idleAt = 13

  const showYear = (): void => {
    const box = yearBox(sky.w, sky.h)
    year = createNumber(o.year, box.x, box.y, box.height, o.perDigit ?? 250, YEAR_HOLD, GOLD, rand)
    o.onBurst?.(0.5)
  }

  return {
    step(t, dt) {
      now = t
      const before = t - dt
      for (const cue of cuesBetween(CUES, before, t)) launchCue(sky, cue, rand)
      if (before < YEAR_AT && t >= YEAR_AT) showYear()
      if (year && stepNumber(year, sky, dt, rand)) year = null
      if (t >= idleAt) {
        launchCue(sky, randomCue(t, PALETTES, rand), rand)
        idleAt = nextIdle(t, rand)
      }
      stepSky(sky, dt, rand)
      stars.time += dt
    },
    draw(ctx) {
      drawStars(ctx, stars)
      drawSea(ctx, sky, o.sea(sky.w, sky.h))
      drawSky(ctx, sky)
      if (year) drawNumber(ctx, year)
      drawFlash(ctx, sky, flashAt(now))
    },
    resize(w, h) {
      resizeSky(sky, w, h)
      stars = createStars(w, h, 0.5, rand)
      year = null
    },
    tap(x, y) {
      launch(
        sky,
        {
          x,
          y,
          kind: randomCue(0, PALETTES, rand).kind,
          colors: PALETTES[Math.floor(rand() * PALETTES.length)],
          size: 0.85
        },
        rand
      )
    },
    faseAt(t): Fase {
      if (t < 0) return 'contagem'
      if (t >= MESSAGE_AT) return 'mensagem'
      return t >= TITLE_AT ? 'titulo' : 'abertura'
    }
  }
}
