import type { GeodeStage } from './geodeStage'
import { makeSprite, type Sprite } from './sceneSprite'

/**
 * O monólito de ametista do marco 50 (pintado uma vez): uma laje enorme em
 * pé, cantos de cima chanfrados, faces em três tons, fraturas e veios de luz
 * por dentro, granulado druso e arestas de gelo. Ocupa o retângulo `st.mono`.
 */

function face(g: CanvasRenderingContext2D, pts: number[], fill: string | CanvasGradient): void {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fillStyle = fill
  g.fill()
}

function grad(g: CanvasRenderingContext2D, y0: number, y1: number, top: string, bottom: string): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1)
  gr.addColorStop(0, top)
  gr.addColorStop(1, bottom)
  return gr
}

/** Ponta facetada (fora do centro) e os ombros, onde as faces do corpo começam. */
const APEX = 0.58
const SHL = 0.6
const SHR = 0.5

/** Contorno do cristal: corpo alto e a ponta em pirâmide torta. */
function outline(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.beginPath()
  g.moveTo(x, y + w * SHL)
  g.lineTo(x + w * APEX, y)
  g.lineTo(x + w, y + w * SHR)
  g.lineTo(x + w, y + h)
  g.lineTo(x, y + h)
  g.closePath()
}

function paintMono(g: CanvasRenderingContext2D, st: GeodeStage, r: () => number): void {
  const { x, y, w, h } = st.mono
  const bot = y + h
  const a = x + w * 0.22
  const b = x + w * 0.74
  outline(g, x, y, w, h)
  g.save()
  g.clip()
  // Três faces (sombra, frente, luz) e o chanfro de cima.
  face(g, [x - 1, y, a, y, a, bot, x - 1, bot], grad(g, y, bot, '#2a0b4d', '#07010f'))
  face(g, [a, y, b, y, b, bot, a, bot], grad(g, y, bot, '#4c1d95', '#12042a'))
  face(g, [b, y, x + w + 1, y, x + w + 1, bot, b, bot], grad(g, y, bot, '#7e22ce', '#1e0738'))
  // Ponta: três facetas (sombra, frente, luz) até o ápice.
  const ax = x + w * APEX
  const ya = y + w * (SHL + 0.06)
  const yb = y + w * (SHR + 0.05)
  face(g, [x, y + w * SHL, ax, y, a, ya], '#3b0f6b')
  face(g, [a, ya, ax, y, b, yb], '#7e22ce')
  face(g, [b, yb, ax, y, x + w, y + w * SHR], '#d8b4fe')
  // Fraturas internas (planos de luz cruzando o cristal).
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 6; i++) {
    const y0 = y + h * (0.1 + r() * 0.8)
    face(g, [x, y0, x + w, y0 - w * (0.2 + r() * 0.4), x + w, y0 - w * (0.17 + r() * 0.4), x, y0 + w * 0.03], i % 2 ? 'rgba(240,171,252,.07)' : 'rgba(192,132,252,.09)')
  }
  for (let i = 0; i < 6; i++) {
    const vx = x + w * (0.1 + r() * 0.8)
    const vg = g.createLinearGradient(vx, y, vx + w * 0.1, bot)
    vg.addColorStop(0, 'rgba(240,171,252,0)')
    vg.addColorStop(0.3, 'rgba(240,171,252,.16)')
    vg.addColorStop(1, 'rgba(168,85,247,0)')
    g.strokeStyle = vg
    g.lineWidth = w * (0.006 + r() * 0.02)
    g.beginPath()
    g.moveTo(vx, y)
    g.lineTo(vx + w * (r() - 0.5) * 0.3, bot)
    g.stroke()
  }
  g.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 900; i++) {
    g.globalAlpha = 0.1 + r() * 0.4
    g.fillStyle = i % 5 === 0 ? '#fdf4ff' : i % 2 ? '#05010a' : '#c4b5fd'
    const s = 0.6 + r() * 1.5
    g.fillRect(x + r() * w, y + r() * h, s, s)
  }
  g.restore()
  // Arestas de gelo.
  g.globalAlpha = 0.85
  g.strokeStyle = '#f5f3ff'
  g.lineJoin = 'round'
  g.lineWidth = Math.max(1, w * 0.007)
  outline(g, x, y, w, h)
  g.stroke()
  g.globalAlpha = 0.4
  g.beginPath()
  g.moveTo(a, bot)
  g.lineTo(a, y + w * (SHL + 0.06))
  g.lineTo(x + w * APEX, y)
  g.lineTo(b, y + w * (SHR + 0.05))
  g.lineTo(b, bot)
  g.stroke()
  g.globalAlpha = 1
}

export function monoSprite(st: GeodeStage, r: () => number): Sprite {
  const m = st.mono
  return makeSprite(m.x, m.y, m.w, m.h, 0.9, (g) => paintMono(g, st, r))
}
