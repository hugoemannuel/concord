import { paintLater, makePiece, type Piece } from './apexPaint'
import type { ApexBakery } from './apexBake'
import { makeNoise } from './genesisNoise'
import { drawGlow, hexA, rng } from './sceneKit'

/**
 * Onda de choque da coroação (marco 100): um anel torto e filamentoso de luz,
 * feito de centenas de brilhos cujo raio varia com o ângulo, aberto em trechos
 * e com fiapos para fora (nunca um "alvo" de círculos fechados). Uma peça por
 * cor; a cena só carimba girando e crescendo.
 */

export const SHELL_PX = 256
/** Raio do anel em unidades da peça (a peça tem 2 × SHELL_HALF de lado). */
const SHELL_HALF = 128
export const SHELL_R = 100

export function makeShell(bakery: ApexBakery, by: number, seed: number, color: string): Piece {
  const p = makePiece(SHELL_HALF * 2, SHELL_HALF * 2, SHELL_PX)
  paintLater(bakery, by, p, (g) => paintShell(g, rng(seed), color))
  return p
}

function paintShell(g: CanvasRenderingContext2D, r: () => number, color: string): void {
  const noise = makeNoise(r)
  const radius = (a: number): number =>
    SHELL_R * (1 + 0.14 * (noise(Math.cos(a) * 2 + 4, Math.sin(a) * 2 + 4) - 0.5))
  g.globalCompositeOperation = 'lighter'
  drawGlow(g, color, 0, 0, SHELL_R * 1.1, 0.12)
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2
    const depth = r() ** 1.6
    const rad = radius(a) * (1 - 0.24 * depth)
    const on = noise(Math.cos(a) * 3 + 11, Math.sin(a) * 3 + 11)
    drawGlow(
      g,
      depth < 0.2 ? '#ffffff' : color,
      Math.cos(a) * rad,
      Math.sin(a) * rad,
      3 + 12 * r() * (1 - depth * 0.5),
      (0.06 + 0.3 * on * on) * (1 - depth * 0.7)
    )
  }
  g.lineCap = 'round'
  g.strokeStyle = hexA(color, 0.55)
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2
    const r0 = radius(a) * 0.98
    const len = SHELL_R * (0.05 + r() ** 2.5 * 0.22)
    g.globalAlpha = 0.15 + 0.35 * r()
    g.lineWidth = 0.6 + r() * 1.4
    g.beginPath()
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
    g.lineTo(Math.cos(a + 0.05) * (r0 + len), Math.sin(a + 0.05) * (r0 + len))
    g.stroke()
  }
}

/** Carimba o anel com o raio `rad` (px da tela), girado e achatado. */
export function drawShell(
  ctx: CanvasRenderingContext2D,
  shell: Piece,
  x: number,
  y: number,
  rad: number,
  rot: number,
  alpha: number,
  squash = 1
): void {
  if (!shell.tex || alpha <= 0.002 || rad <= 1) return
  const k = rad / SHELL_R
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, squash)
  ctx.rotate(rot)
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(shell.tex.canvas, -SHELL_HALF * k, -SHELL_HALF * k, SHELL_HALF * 2 * k, SHELL_HALF * 2 * k)
  ctx.restore()
}
