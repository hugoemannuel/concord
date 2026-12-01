import { makeSprite, type Sprite } from './sceneSprite'
import type { EmberTex } from './emberTextures'

/**
 * A fênix da nova (pré-desenhada uma vez): asas abertas de penas de fogo em
 * camadas, cada pena um degradê da base à ponta (branco, amarelo, laranja,
 * rubi e ponta violeta), corpo de chama, cabeça com crista e a cauda longa de
 * chamas enrolando. Por cima, a textura do fogo dá o turbilhão.
 */

const WING_N = 22
export const BIRD_SIZE = 1520

/** Pena: base larga, barriga no meio e ponta fina, curvada por `bend`, com degradê. */
function feather(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bend: number, w: number, a: number): void {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const mx = x0 + dx * 0.45 + nx * bend * len
  const my = y0 + dy * 0.45 + ny * bend * len
  const grad = g.createLinearGradient(x0, y0, x1, y1)
  grad.addColorStop(0, `rgba(255,255,255,${0.95 * a})`)
  grad.addColorStop(0.22, `rgba(253,224,71,${0.85 * a})`)
  grad.addColorStop(0.5, `rgba(249,115,22,${0.7 * a})`)
  grad.addColorStop(0.8, `rgba(190,24,40,${0.55 * a})`)
  grad.addColorStop(1, `rgba(139,92,246,${0.5 * a})`)
  g.beginPath()
  g.moveTo(x0 + nx * w * 0.5, y0 + ny * w * 0.5)
  g.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1)
  g.quadraticCurveTo(mx - nx * w, my - ny * w, x0 - nx * w * 0.5, y0 - ny * w * 0.5)
  g.closePath()
  g.fillStyle = grad
  g.fill()
}

/** Uma asa (`s` ±1): o braço sobe em arco e duas camadas de penas pendem dele. */
function wing(g: CanvasRenderingContext2D, s: number, r: () => number): void {
  for (let layer = 0; layer < 2; layer++) {
    const long = layer === 0 ? 1.25 : 0.7
    for (let i = WING_N; i >= 0; i--) {
      const u = i / WING_N
      const bx = s * (24 + 330 * u)
      const by = -40 - 200 * u + 110 * u * u
      const ang = Math.PI / 2 - s * (0.1 + 1.3 * u ** 1.3) + (r() - 0.5) * 0.08
      const len = (90 + 190 * u ** 1.1 + r() * 30) * long
      feather(g, bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, s * 0.08, (34 - 12 * u) * (layer === 0 ? 1.2 : 0.8), layer === 0 ? 0.55 : 0.9)
    }
  }
  feather(g, s * 10, -30, s * 354, -130, -s * 0.06, 34, 1)
}

/** Cauda: chamas longas descendo e enrolando para fora. */
function tail(g: CanvasRenderingContext2D, r: () => number): void {
  for (let i = 0; i < 7; i++) {
    const s = i % 2 === 0 ? 1 : -1
    const spread = (i >> 1) * 40
    feather(g, s * 6, 60, s * (20 + spread + r() * 20), 300 + spread * 1.4, -s * (0.18 + r() * 0.1), 30 - (i >> 1) * 4, 0.85)
  }
}

function paintBird(g: CanvasRenderingContext2D, r: () => number, tex: EmberTex): void {
  g.globalCompositeOperation = 'lighter'
  wing(g, 1, r)
  wing(g, -1, r)
  tail(g, r)
  // Corpo de chama, cabeça erguida com bico e crista.
  feather(g, 0, 110, 0, -90, 0, 70, 1)
  feather(g, 0, -50, 10, -150, 0.06, 32, 1)
  feather(g, 8, -140, 52, -122, 0.15, 10, 1)
  for (let i = 0; i < 4; i++) feather(g, 4, -132, -40 - i * 18, -210 + i * 22, -0.2, 9, 0.9)
  // O turbilhão do fogo por cima (só onde já há pena).
  g.globalCompositeOperation = 'source-atop'
  const fire = g.createPattern(tex.fireTile, 'repeat')
  if (fire) {
    g.globalAlpha = 0.45
    g.fillStyle = fire
    g.fillRect(-760, -380, 1520, 900)
    g.globalAlpha = 1
  }
  g.globalCompositeOperation = 'source-over'
}

export function makeBird(w: number, r: () => number, tex: EmberTex): Sprite {
  const res = Math.min(0.85, Math.max(0.45, w / BIRD_SIZE))
  return makeSprite(-760, -380, BIRD_SIZE, 900, res, (g) => paintBird(g, r, tex))
}
