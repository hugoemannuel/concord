import { drawGlow, prog, sparkle } from './sceneKit'
import { PALE } from './voidArt'
import type { VoidStage } from './voidStage'
import { CRT_FROM, DUST_FROM, lineAt, VOID_IMPACT_MS } from './voidTimeline'

/**
 * O silêncio do marco 80: depois do horizonte, preto de verdade e um único
 * traço branco que treme e afina até virar um ponto. Também o fecho da
 * imagem numa linha logo antes (como uma TV velha desligando) e os brilhos
 * da poeira de estrelas no fim.
 */

const POINTS = 40

/** A imagem achatada: preto em volta da faixa que sobra e a linha acendendo no meio. */
export function drawCrtBand(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  t: number,
  crt: number
): void {
  if (t < CRT_FROM || t >= VOID_IMPACT_MS) return
  const k = prog(t, CRT_FROM, VOID_IMPACT_MS)
  const half = (st.h * crt) / 2
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, st.w, st.ny - half)
  ctx.fillRect(0, st.ny + half, st.w, st.h)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k ** 2
  ctx.fillStyle = '#ffffff'
  const core = Math.max(1.5 * st.unit, Math.min(5 * st.unit, half * 0.06))
  ctx.fillRect(0, st.ny - core / 2, st.w, core)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawSilence(ctx: CanvasRenderingContext2D, st: VoidStage, t: number): void {
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, st.w, st.h)
  const line = lineAt(t)
  if (line.thick <= 0) return
  const half = line.half * st.w
  const thick = line.thick * st.unit
  ctx.globalCompositeOperation = 'lighter'
  if (half > 1) {
    ctx.lineCap = 'round'
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? '#ffffff' : PALE
      ctx.globalAlpha = pass ? 1 : 0.35
      ctx.lineWidth = pass ? thick : thick * 4
      ctx.beginPath()
      for (let i = 0; i <= POINTS; i++) {
        const x = st.cx - half + (2 * half * i) / POINTS
        const wob =
          Math.sin(i * 1.7 + t * 0.9) * 1.2 +
          Math.sin(i * 0.43 - t * 0.31) * 1.6 +
          Math.sin(t * 0.21) * 1.4
        const y = st.ny + wob * line.jitter * st.unit
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  }
  drawGlow(ctx, '#ffffff', st.cx, st.ny, (6 + 10 * (1 - line.half * 2)) * st.unit, 0.9)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Brilhos parados em volta do número na poeira de estrelas: x, y, fase, tamanho. */
export function makeGlints(st: VoidStage, n: number, r: () => number): Float32Array {
  const g = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2
    const d = 0.55 + r() * 0.6
    g[i * 4] = st.cx + Math.cos(a) * st.fontPx * 1.15 * d
    g[i * 4 + 1] = st.ny + Math.sin(a) * st.fontPx * 0.7 * d
    g[i * 4 + 2] = r() * 900
    g[i * 4 + 3] = (3 + r() * 5) * st.unit
  }
  return g
}

export function drawGlints(
  ctx: CanvasRenderingContext2D,
  g: Float32Array,
  t: number,
  alpha: number
): void {
  if (t < DUST_FROM || alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < g.length; i += 4) {
    const lt = (t - DUST_FROM - g[i + 2] * 0.5 + 900) % 900
    const tw = Math.sin((lt / 900) * Math.PI) ** 2
    sparkle(ctx, g[i], g[i + 1], g[i + 3] * tw, i % 8 ? '#ffffff' : PALE, alpha * tw, t * 0.0015)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
