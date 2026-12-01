import { drawGlow } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'

/**
 * O leviatã do marco 40: uma baleia gigante em silhueta (comprimento 1,
 * cabeça em -0,5, nadando para a esquerda), com pontos bioluminescentes no
 * flanco e o olho aceso. A silhueta é pré-desenhada; os pontos piscam por
 * quadro (posições fixas, só brilhos).
 */

const GLOW = '#67e8f9'
const EYE = '#e0f7ff'
/** Pontos de luz no flanco, em [u0, v0, u1, v1…] (unidades do corpo). */
const DOTS: number[] = []
for (let i = 0; i < 16; i++) {
  const u = -0.34 + (i / 15) * 0.72
  DOTS.push(u, 0.018 + Math.sin(i * 0.9) * 0.006 + (u > 0.2 ? -0.012 : 0))
}
for (let i = 0; i < 6; i++) DOTS.push(-0.26 + i * 0.1, -0.05 + Math.abs(i - 2.5) * 0.004)
const EYE_U = -0.405
const EYE_V = -0.012

function paintBody(g: CanvasRenderingContext2D): void {
  const skin = g.createLinearGradient(0, -0.1, 0, 0.1)
  skin.addColorStop(0, '#174290')
  skin.addColorStop(0.16, '#08204f')
  skin.addColorStop(0.6, '#030e2a')
  skin.addColorStop(1, '#01071a')
  g.fillStyle = skin
  g.beginPath()
  g.moveTo(-0.5, 0.005)
  g.bezierCurveTo(-0.49, -0.06, -0.38, -0.088, -0.25, -0.085)
  g.bezierCurveTo(-0.05, -0.08, 0.12, -0.06, 0.2, -0.05)
  // Barbatana dorsal pequena.
  g.quadraticCurveTo(0.235, -0.085, 0.26, -0.042)
  g.bezierCurveTo(0.34, -0.03, 0.4, -0.018, 0.44, -0.012)
  // Cauda (duas pontas).
  g.bezierCurveTo(0.47, -0.04, 0.5, -0.11, 0.56, -0.12)
  g.quadraticCurveTo(0.54, -0.05, 0.505, 0)
  g.quadraticCurveTo(0.54, 0.05, 0.56, 0.12)
  g.bezierCurveTo(0.5, 0.11, 0.47, 0.04, 0.44, 0.012)
  g.bezierCurveTo(0.3, 0.03, 0.1, 0.07, -0.12, 0.075)
  // Nadadeira peitoral.
  g.quadraticCurveTo(-0.1, 0.17, -0.02, 0.2)
  g.quadraticCurveTo(-0.14, 0.18, -0.2, 0.078)
  g.bezierCurveTo(-0.36, 0.08, -0.47, 0.06, -0.5, 0.005)
  g.closePath()
  g.fill()
}

export interface Leviathan {
  body: Sprite
}

export function makeLeviathan(): Leviathan {
  return { body: makeSprite(-0.52, -0.14, 1.1, 0.36, 900, paintBody) }
}

/**
 * Desenha o leviatã com o centro em (x, y), `len` px de comprimento.
 * `glow` acende os pontos e o olho; `t` faz eles pulsarem em onda.
 */
export function drawLeviathan(
  ctx: CanvasRenderingContext2D,
  lev: Leviathan,
  x: number,
  y: number,
  len: number,
  alpha: number,
  glow: number,
  t: number
): void {
  if (alpha <= 0.002) return
  // Nado: sobe e desce devagar e inclina junto.
  const bob = Math.sin(t * 0.0016) * len * 0.012
  const tilt = Math.cos(t * 0.0016) * 0.03
  stamp(ctx, lev.body, x, y + bob, tilt, len, alpha)
  if (glow <= 0.01) return
  const cos = Math.cos(tilt)
  const sin = Math.sin(tilt)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < DOTS.length; i += 2) {
    const u = DOTS[i] * len
    const v = DOTS[i + 1] * len
    const pulse = 0.55 + 0.45 * Math.sin(t * 0.006 - i * 0.5)
    drawGlow(
      ctx,
      GLOW,
      x + u * cos - v * sin,
      y + bob + u * sin + v * cos,
      len * 0.014,
      glow * pulse * alpha
    )
  }
  const eu = EYE_U * len
  const ev = EYE_V * len
  const ex = x + eu * cos - ev * sin
  const ey = y + bob + eu * sin + ev * cos
  drawGlow(ctx, GLOW, ex, ey, len * 0.05, glow * 0.8 * alpha)
  drawGlow(ctx, EYE, ex, ey, len * 0.016, glow * alpha)
  ctx.globalCompositeOperation = 'source-over'
}
