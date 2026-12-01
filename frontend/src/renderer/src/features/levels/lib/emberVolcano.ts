import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import { eruptAt } from './emberTimeline'

/**
 * O vulcão no horizonte: cone de encostas côncavas com sulcos e estratos de
 * rocha, a cratera em dente com a borda acesa, e os rios de lava descendo as
 * encostas (peça à parte, que acende com a erupção).
 */

export interface Volcano {
  rock: Sprite
  lava: Sprite
}

/** Contorno do vulcão: encostas côncavas e a cratera em dente. */
function cone(g: CanvasRenderingContext2D, st: EmberStage): void {
  const { cx, horizon: base, craterY: top, volcanoHalf: half } = st
  const lip = half * 0.13
  const hgt = base - top
  g.beginPath()
  g.moveTo(cx - half * 1.1, base + 2)
  g.bezierCurveTo(cx - half * 0.45, base - hgt * 0.08, cx - lip * 2, top + hgt * 0.3, cx - lip, top + 2)
  g.lineTo(cx - lip * 0.6, top - hgt * 0.02)
  g.lineTo(cx - lip * 0.25, top + hgt * 0.03)
  g.lineTo(cx + lip * 0.2, top - hgt * 0.01)
  g.lineTo(cx + lip * 0.55, top + hgt * 0.035)
  g.lineTo(cx + lip, top - hgt * 0.015)
  g.bezierCurveTo(cx + lip * 2.1, top + hgt * 0.3, cx + half * 0.5, base - hgt * 0.07, cx + half * 1.1, base + 2)
  g.closePath()
}

/** x da encosta na altura y (aproximação da curva, para os sulcos). */
function slopeX(st: EmberStage, side: number, u: number): number {
  const lip = st.volcanoHalf * 0.13
  return st.cx + side * (lip + (st.volcanoHalf * 1.05 - lip) * u ** 1.8)
}

function paintRock(g: CanvasRenderingContext2D, st: EmberStage, r: () => number): void {
  const hgt = st.horizon - st.craterY
  cone(g, st)
  const grad = g.createLinearGradient(0, st.craterY, 0, st.horizon)
  grad.addColorStop(0, '#3a110b')
  grad.addColorStop(0.18, '#170708')
  grad.addColorStop(1, '#080304')
  g.fillStyle = grad
  g.fill()
  g.save()
  g.clip()
  // Sulcos descendo da cratera e estratos de rocha atravessados.
  g.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const side = r() < 0.5 ? -1 : 1
    const f = r()
    const x0 = st.cx + side * st.volcanoHalf * 0.12 * f
    g.beginPath()
    g.moveTo(x0, st.craterY + hgt * 0.04)
    for (let k = 1; k <= 6; k++) {
      const u = k / 6
      g.lineTo(slopeX(st, side, u) * (0.35 + 0.65 * f) + x0 * (0.65 - 0.65 * f) + (r() - 0.5) * 6, st.craterY + hgt * u)
    }
    g.strokeStyle = i % 3 === 0 ? 'rgba(122,40,22,.55)' : 'rgba(0,0,0,.6)'
    g.lineWidth = 1 + r() * 2.5
    g.stroke()
  }
  for (let i = 0; i < 26; i++) {
    const u = r()
    const y = st.craterY + hgt * u
    const half = slopeX(st, 1, u) - st.cx
    const x = st.cx + (r() - 0.5) * half * 1.6
    g.beginPath()
    g.moveTo(x - half * 0.15, y)
    g.quadraticCurveTo(x, y + 3, x + half * 0.18, y + 1)
    g.strokeStyle = 'rgba(0,0,0,.45)'
    g.lineWidth = 1.5
    g.stroke()
  }
  g.restore()
  cone(g, st)
  g.strokeStyle = '#5c1a10'
  g.lineWidth = 1.5
  g.stroke()
}

function paintLava(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, res: number): void {
  const hgt = st.horizon - st.craterY
  const layers: [number, string, number][] = [
    [6, '#dc2626', 22],
    [2.6, '#fb923c', 8],
    [1, '#fef3c7', 0]
  ]
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (let i = 0; i < 9; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const f = 0.2 + r() * 0.8
    const len = 0.45 + r() * 0.55
    const ph = r() * 6
    for (const [lw, color, blur] of layers) {
      g.shadowColor = color
      g.shadowBlur = blur * res
      g.beginPath()
      g.moveTo(st.cx + side * st.volcanoHalf * 0.08 * r(), st.craterY + 2)
      for (let k = 1; k <= 12; k++) {
        const u = (k / 12) * len
        const x = slopeX(st, side, u) * f + st.cx * (1 - f) + Math.sin(u * 14 + ph) * st.volcanoHalf * 0.03
        g.lineTo(x, st.craterY + hgt * u)
      }
      g.lineWidth = lw * st.unit * (1.2 - 0.5 * f)
      g.strokeStyle = color
      g.stroke()
    }
  }
  g.shadowBlur = 0
  // Borda da cratera em brasa.
  g.beginPath()
  g.ellipse(st.cx, st.craterY + 2, st.volcanoHalf * 0.12, hgt * 0.025, 0, 0, Math.PI * 2)
  g.fillStyle = '#fde68a'
  g.shadowColor = '#f97316'
  g.shadowBlur = 18 * res
  g.fill()
  g.shadowBlur = 0
}

export function makeVolcano(st: EmberStage, r: () => number): Volcano {
  const pad = st.h * 0.06
  const x = st.cx - st.volcanoHalf * 1.15
  const y = st.craterY - pad
  const w = st.volcanoHalf * 2.3
  const h = st.horizon - st.craterY + pad + 6
  return {
    rock: makeSprite(x, y, w, h, 0.75, (g) => paintRock(g, st, r)),
    lava: makeSprite(x, y, w, h, 1, (g) => paintLava(g, st, r, 1))
  }
}

/** O vulcão e a lava das encostas (acende na erupção). */
export function drawVolcano(ctx: CanvasRenderingContext2D, st: EmberStage, v: Volcano, t: number, k: number): void {
  stamp(ctx, v.rock, 0, 0, 0, 1, k)
  ctx.globalCompositeOperation = 'lighter'
  const e = eruptAt(t)
  stamp(ctx, v.lava, 0, 0, 0, 1, (0.35 + 0.65 * e) * k)
  drawSoft(ctx, '#fbbf24', st.cx, st.craterY, st.volcanoHalf * (0.3 + 0.4 * e), (0.6 + 0.4 * e) * k, 0.6)
  ctx.globalCompositeOperation = 'source-over'
}
