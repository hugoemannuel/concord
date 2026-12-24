// O ano escrito com faíscas: os pontos de cada algarismo e o voo delas, do
// estouro até o lugar, onde ficam cintilando antes de cair como chuva dourada.

import { addSpark, drawSparks, type Sky, type Spark } from './fogos'
import { between, clamp01, pick, type CenaCtx, type Rand } from './types'

interface Point {
  x: number
  y: number
}

const DIGIT_H = 1.5
const GAP = 0.34
/** Meia grossura do algarismo: as faíscas se espalham em volta do traço. */
const HALF_STROKE = 0.1

const arcPoints = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number
): Point[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }
  })

/** O traço de cada algarismo numa caixa de 1 x 1,5. */
const STROKES: Record<string, Point[]> = {
  '0': arcPoints(0.5, 0.75, 0.48, 0.75, -90, 270),
  '2': [...arcPoints(0.5, 0.47, 0.47, 0.47, -165, 35), { x: 0.05, y: 1.5 }, { x: 1, y: 1.5 }],
  '7': [
    { x: 0.02, y: 0 },
    { x: 1, y: 0 },
    { x: 0.36, y: 1.5 }
  ]
}

/** `count` pontos a passos iguais ao longo do traço. */
export function alongStroke(path: readonly Point[], count: number): Point[] {
  const steps = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y))
  const total = steps.reduce((a, b) => a + b, 0)
  return Array.from({ length: count }, (_, i) => {
    let left = (i / Math.max(1, count - 1)) * total
    let k = 0
    while (k < steps.length - 1 && left > steps[k]) left -= steps[k++]
    const f = steps[k] > 0 ? clamp01(left / steps[k]) : 0
    return {
      x: path[k].x + (path[k + 1].x - path[k].x) * f,
      y: path[k].y + (path[k + 1].y - path[k].y) * f
    }
  })
}

/** Os pontos de "2027" (só 0, 2 e 7), centrados em 0,0, numa altura de 1. */
export function numberPoints(text: string, perDigit: number, rand: Rand): Point[][] {
  const width = text.length + GAP * (text.length - 1)
  return [...text].map((d, i) =>
    alongStroke(STROKES[d] ?? [], perDigit).map((p) => ({
      x: (p.x + i * (1 + GAP) - width / 2 + between(-HALF_STROKE, HALF_STROKE, rand())) / DIGIT_H,
      y: (p.y - DIGIT_H / 2 + between(-HALF_STROKE, HALF_STROKE, rand())) / DIGIT_H
    }))
  )
}

interface Flying {
  from: Point
  to: Point
  delay: number
  color: string
  size: number
  phase: number
}

export interface NumberShow {
  age: number
  /** Segundos até começar a cair. */
  hold: number
  parts: Flying[]
}

const FLY = 1.1

/** Largura do número em relação à altura dele ("2027"). */
export const NUMBER_ASPECT = (4 + GAP * 3) / DIGIT_H

/**
 * O ano saindo de um estouro por algarismo. `cx`, `cy` e `height` em px; cada
 * algarismo nasce no centro dele.
 */
export function createNumber(
  text: string,
  cx: number,
  cy: number,
  height: number,
  perDigit: number,
  hold: number,
  colors: readonly string[],
  rand: Rand
): NumberShow {
  const parts = numberPoints(text, perDigit, rand).flatMap((points, digit) => {
    const mid = points.reduce((sum, p) => sum + p.x, 0) / Math.max(1, points.length)
    return points.map((p) => ({
      from: { x: cx + mid * height, y: cy },
      to: { x: cx + p.x * height, y: cy + p.y * height },
      delay: digit * 0.16 + rand() * 0.12,
      color: pick(colors, rand()),
      size: pick([0.7, 1, 1.35], rand()) * Math.max(1.2, height / 88),
      phase: rand() * 20
    }))
  })
  return { age: 0, hold, parts }
}

const flown = (n: NumberShow, p: Flying): number => 1 - (1 - clamp01((n.age - p.delay) / FLY)) ** 3

/** Avança; ao fim do `hold`, vira chuva de faíscas no céu e devolve true. */
export function stepNumber(n: NumberShow, sky: Sky, dt: number, rand: Rand): boolean {
  n.age += dt
  if (n.age < n.hold) return false
  for (const p of n.parts) {
    addSpark(sky, {
      x: p.to.x,
      y: p.to.y,
      vx: between(-26, 26, rand()) * sky.unit,
      vy: between(-30, 12, rand()) * sky.unit,
      age: 0,
      life: between(1.2, 2.6, rand()),
      size: p.size,
      color: p.color,
      drag: 0.7,
      gravity: 74 * sky.unit,
      tail: 0.12,
      twinkle: true
    })
  }
  return true
}

/** As faíscas do número agora, no formato do desenho dos fogos. */
export function numberSparks(n: NumberShow): Spark[] {
  return n.parts
    .filter((p) => n.age >= p.delay)
    .map((p) => {
      const f = flown(n, p)
      const moving = 1 - f
      const pulse = 0.72 + 0.28 * Math.sin(n.age * 7 + p.phase)
      return {
        x: p.from.x + (p.to.x - p.from.x) * f,
        y: p.from.y + (p.to.y - p.from.y) * f,
        vx: (p.to.x - p.from.x) * moving * 2,
        vy: (p.to.y - p.from.y) * moving * 2,
        // Vida "parada" no ponto em que sparkAlpha dá o brilho do pulso.
        age: 1 - pulse / 1.7,
        life: 1,
        size: p.size,
        color: p.color,
        drag: 0,
        gravity: 0,
        tail: 0.1,
        twinkle: false
      }
    })
}

export function drawNumber(ctx: CenaCtx, n: NumberShow): void {
  ctx.globalCompositeOperation = 'lighter'
  drawSparks(ctx, numberSparks(n))
  ctx.globalCompositeOperation = 'source-over'
}
