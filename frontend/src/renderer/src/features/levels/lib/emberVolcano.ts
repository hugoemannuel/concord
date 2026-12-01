import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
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

function paintRock(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, rock: CanvasPattern | null): void {
  const hgt = st.horizon - st.craterY
  cone(g, st)
  g.fillStyle = rock ?? '#170708'
  g.fill()
  g.save()
  g.clip()
  // Luz: a cratera acende o topo; as encostas somem no escuro e no vermelho do chão.
  const grad = g.createLinearGradient(0, st.craterY, 0, st.horizon)
  grad.addColorStop(0, 'rgba(234,88,12,.55)')
  grad.addColorStop(0.2, 'rgba(20,5,5,.35)')
  grad.addColorStop(0.8, 'rgba(0,0,0,.55)')
  grad.addColorStop(1, 'rgba(90,24,10,.4)')
  g.fillStyle = grad
  g.fillRect(st.cx - st.volcanoHalf * 1.2, st.craterY - 10, st.volcanoHalf * 2.4, hgt + 12)
  // Sulcos descendo da cratera (sombra, sem contorno).
  g.lineCap = 'round'
  for (let i = 0; i < 40; i++) {
    const side = r() < 0.5 ? -1 : 1
    const f = r()
    const x0 = st.cx + side * st.volcanoHalf * 0.12 * f
    g.beginPath()
    g.moveTo(x0, st.craterY + hgt * 0.04)
    for (let k = 1; k <= 6; k++) {
      const u = k / 6
      g.lineTo(slopeX(st, side, u) * (0.35 + 0.65 * f) + x0 * (0.65 - 0.65 * f) + (r() - 0.5) * 6, st.craterY + hgt * u)
    }
    g.strokeStyle = 'rgba(0,0,0,.45)'
    g.lineWidth = 2 + r() * 5
    g.stroke()
  }
  g.restore()
}

/** Um rio de lava descendo a encosta: fita que alarga, halo borrado e textura de lava. */
function stream(g: CanvasRenderingContext2D, st: EmberStage, side: number, f: number, len: number, ph: number, wide: number): void {
  const hgt = st.horizon - st.craterY
  const n = 14
  g.beginPath()
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j <= n; j++) {
      const k = pass === 0 ? j : n - j
      const u = (k / n) * len
      const x = slopeX(st, side, u) * f + st.cx * (1 - f) + Math.sin(u * 14 + ph) * st.volcanoHalf * 0.03
      const half = wide * st.unit * (1.5 + 7 * u) * (pass === 0 ? -1 : 1)
      g.lineTo(x + half, st.craterY + hgt * u)
    }
  }
  g.closePath()
}

function paintLava(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, lava: CanvasPattern | null): void {
  const streams: number[] = []
  for (let i = 0; i < 9; i++) streams.push(i % 2 === 0 ? -1 : 1, 0.2 + r() * 0.8, 0.45 + r() * 0.55, r() * 6, 0.6 + r() * 0.6)
  for (let pass = 0; pass < 2; pass++) {
    g.filter = pass === 0 ? 'blur(10px)' : 'none'
    for (let i = 0; i < streams.length; i += 5) {
      stream(g, st, streams[i], streams[i + 1], streams[i + 2], streams[i + 3], streams[i + 4] * (pass === 0 ? 2.2 : 1))
      g.fillStyle = pass === 0 ? 'rgba(220,38,38,.7)' : (lava ?? '#f97316')
      g.fill()
    }
  }
  g.filter = 'none'
  // A boca da cratera em brasa.
  g.beginPath()
  g.ellipse(st.cx, st.craterY + 2, st.volcanoHalf * 0.12, (st.horizon - st.craterY) * 0.025, 0, 0, Math.PI * 2)
  g.fillStyle = lava ?? '#fde68a'
  g.shadowColor = '#f97316'
  g.shadowBlur = 18
  g.fill()
  g.shadowBlur = 0
}

export function makeVolcano(st: EmberStage, r: () => number, tex: EmberTex): Volcano {
  const pad = st.h * 0.06
  const x = st.cx - st.volcanoHalf * 1.15
  const y = st.craterY - pad
  const w = st.volcanoHalf * 2.3
  const h = st.horizon - st.craterY + pad + 6
  return {
    rock: makeSprite(x, y, w, h, 0.75, (g) => paintRock(g, st, r, g.createPattern(tex.rockTile, 'repeat'))),
    lava: makeSprite(x, y, w, h, 1, (g) => paintLava(g, st, r, g.createPattern(tex.lavaTile, 'repeat')))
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
