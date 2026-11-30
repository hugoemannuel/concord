import type { SceneInput } from './milestoneScenes'
import { drawGlow, easeIn, easeOut, hexA, prog, window4, type Scene } from './sceneKit'

export const RIPPLE_IMPACT_MS = 460

const WHITE = '#ffffff'

/** Escurece/apaga tudo no fim da cena. */
const tailFade = (t: number, d: number): number => 1 - prog(t, d * 0.82, d)

/** 40 · Safira: uma gota cai no meio, espirra e a água ondula com bolhas. */
export function rippleScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const impact = RIPPLE_IMPACT_MS
  const splashN = Math.floor(s.budget * 0.35)
  const bubbleN = s.budget - splashN
  const maxR = Math.max(s.w, s.h) * 0.75
  const splash = Array.from({ length: splashN }, () => {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.4
    const v = 0.35 + r() * 0.55
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 2 + r() * 3 }
  })
  const bubbles = Array.from({ length: bubbleN }, () => ({
    x: r() * s.w,
    y0: s.h + 20 + r() * 80,
    v: 0.18 + r() * 0.3,
    wob: r() * Math.PI * 2,
    size: 3 + r() * 7,
    delay: impact + r() * 1400
  }))
  const waves = [0, 220, 440, 660, 880, 1500, 1700]
  const layers = [
    { k: 1, color: s.color, lw: 5 },
    { k: 0.94, color: WHITE, lw: 2 },
    { k: 0.86, color: s.accent, lw: 3 }
  ]
  // Tinta azul funda (força no globalAlpha).
  const tintGrad = c0.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, maxR)
  tintGrad.addColorStop(0, hexA(s.color, 0.6))
  tintGrad.addColorStop(1, hexA(s.accent, 1))
  return {
    particles: s.budget,
    draw(ctx, t) {
      const fade = tailFade(t, s.durationMs)
      const tint = window4(t, 0, 400, 2200, s.durationMs) * 0.32
      if (tint > 0) {
        ctx.globalAlpha = tint
        ctx.fillStyle = tintGrad
        ctx.fillRect(0, 0, s.w, s.h)
        ctx.globalAlpha = 1
      }
      // Gota caindo.
      if (t < impact) {
        const y = -40 + (s.cy + 40) * easeIn(t / impact)
        ctx.save()
        ctx.translate(s.cx, y)
        ctx.scale(1, 1.6)
        ctx.beginPath()
        ctx.arc(0, 0, 9, 0, Math.PI * 2)
        ctx.globalAlpha = 0.95
        ctx.fillStyle = WHITE
        ctx.fill()
        ctx.restore()
        drawGlow(ctx, s.color, s.cx, y, 40, 0.8)
      }
      // Gota menor que volta a cair (segunda ondulação).
      const bounce = prog(t, 900, 1500)
      if (bounce > 0 && bounce < 1) {
        ctx.beginPath()
        ctx.arc(s.cx, s.cy - Math.sin(bounce * Math.PI) * 120, 6, 0, Math.PI * 2)
        ctx.globalAlpha = 0.9 * fade
        ctx.fillStyle = WHITE
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(
        ctx,
        s.color,
        s.cx,
        s.cy,
        180 + 100 * s.power,
        window4(t, impact, impact + 80, impact + 100, impact + 700)
      )
      for (let i = 0; i < waves.length; i++) {
        const start = impact + waves[i]
        const p = prog(t, start, start + 1800)
        if (p <= 0 || p >= 1) continue
        const rx = maxR * easeOut(p) * (i >= 5 ? 0.6 : 1)
        ctx.globalAlpha = (1 - p) * fade * 0.9
        for (const layer of layers) {
          ctx.beginPath()
          ctx.ellipse(s.cx, s.cy, rx * layer.k, rx * layer.k * 0.36, 0, 0, Math.PI * 2)
          ctx.lineWidth = layer.lw * (1 - p) + 0.5
          ctx.strokeStyle = layer.color
          ctx.stroke()
        }
      }
      ctx.globalCompositeOperation = 'source-over'
      const lt = t - impact
      if (lt >= 0 && lt <= 1100) {
        ctx.globalAlpha = (1 - lt / 1100) * 0.95
        ctx.fillStyle = WHITE
        for (const d of splash) {
          ctx.beginPath()
          ctx.arc(s.cx + d.vx * lt, s.cy + d.vy * lt + 0.0009 * lt * lt, d.size, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      for (const bb of bubbles) {
        const bt = t - bb.delay
        if (bt < 0) continue
        const y = bb.y0 - bb.v * bt
        if (y < -20) continue
        const x = bb.x + Math.sin(bb.wob + bt * 0.006) * 10
        ctx.beginPath()
        ctx.arc(x, y, bb.size, 0, Math.PI * 2)
        ctx.lineWidth = 1.5
        ctx.globalAlpha = 0.7 * fade
        ctx.strokeStyle = WHITE
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x - bb.size * 0.35, y - bb.size * 0.35, bb.size * 0.25, 0, Math.PI * 2)
        ctx.globalAlpha = 0.8 * fade
        ctx.fillStyle = WHITE
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
  }
}
