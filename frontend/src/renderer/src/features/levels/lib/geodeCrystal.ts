/**
 * Pintura dos cristais de ametista do marco 50 (só na montagem, dentro das
 * peças pré-desenhadas): prisma de seis faces visto de lado, com a ponta
 * facetada, faces em tons diferentes, a luz somada por dentro e as arestas
 * de gelo; sombras frias (azul-violeta) e brilho rosa em alguns. Os aglomerados saem de uma base e se abrem em leque.
 */

/** Tons de um cristal: escura (face da sombra), média, clara, brilho e ponta. */
export interface CrystalTone {
  dark: string
  mid: string
  light: string
  glow: string
  tip: string
  edge: string
}

/** Do fundo (apagado) à frente (aceso). */
export const TONES: readonly CrystalTone[] = [
  {
    dark: '#080a24',
    mid: '#1c1a52',
    light: '#3b2a86',
    glow: '#4f46e5',
    tip: '#8b8cf6',
    edge: '#818cf8'
  },
  {
    dark: '#1a1050',
    mid: '#5b21b6',
    light: '#8b5cf6',
    glow: '#a855f7',
    tip: '#e0f2fe',
    edge: '#e0f2fe'
  },
  {
    dark: '#2b0d63',
    mid: '#7e22ce',
    light: '#c084fc',
    glow: '#ec4899',
    tip: '#f0f9ff',
    edge: '#f0f9ff'
  }
]

function face(g: CanvasRenderingContext2D, pts: number[], fill: string | CanvasGradient): void {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fillStyle = fill
  g.fill()
}

/** Degradê ao longo do cristal: base apagada, ponta acesa. */
function lengthGrad(
  g: CanvasRenderingContext2D,
  len: number,
  base: string,
  top: string
): CanvasGradient {
  const grad = g.createLinearGradient(0, 0, 0, -len)
  grad.addColorStop(0, base)
  grad.addColorStop(0.55, top)
  grad.addColorStop(1, top)
  return grad
}

/**
 * Um cristal com a base em (x, y), apontando para `ang` (0 = para cima, em
 * radianos no sentido horário), `len` de comprimento e `wid` de largura.
 */
export function paintCrystal(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  len: number,
  wid: number,
  tone: CrystalTone,
  pink = false
): void {
  const hw = wid / 2
  const tl = Math.min(len * 0.45, wid * 0.95)
  const top = -(len - tl)
  const a = -hw * 0.3
  const b = hw * 0.42
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  // Faces do corpo (sombra, frente, luz) e da ponta.
  face(g, [-hw, 0, a, hw * 0.12, a, top - tl * 0.2, -hw, top], lengthGrad(g, len, '#07020f', tone.dark))
  face(g, [a, hw * 0.12, b, hw * 0.1, b, top - tl * 0.12, a, top - tl * 0.2], lengthGrad(g, len, tone.dark, tone.mid))
  face(g, [b, hw * 0.1, hw, 0, hw, top, b, top - tl * 0.12], lengthGrad(g, len, tone.mid, tone.light))
  face(g, [-hw, top, a, top - tl * 0.2, hw * 0.05, -len], tone.mid)
  face(g, [a, top - tl * 0.2, b, top - tl * 0.12, hw * 0.05, -len], tone.light)
  face(g, [b, top - tl * 0.12, hw, top, hw * 0.05, -len], tone.tip)
  // Luz por dentro (somada) e o brilho rosa na ponta de alguns.
  g.globalCompositeOperation = 'lighter'
  const core = g.createLinearGradient(0, 0, 0, -len)
  core.addColorStop(0, 'rgba(0,0,0,0)')
  core.addColorStop(0.7, pink ? 'rgba(236,72,153,.35)' : 'rgba(168,85,247,.3)')
  core.addColorStop(1, pink ? 'rgba(253,164,215,.55)' : 'rgba(233,213,255,.45)')
  face(g, [a * 0.6, 0, b * 0.8, 0, b * 0.6, top, hw * 0.05, -len * 0.98, a * 0.5, top], core)
  g.globalCompositeOperation = 'source-over'
  // Arestas de gelo.
  g.lineJoin = 'round'
  g.lineWidth = Math.max(0.6, wid * 0.035)
  g.strokeStyle = tone.edge
  g.globalAlpha = 0.55
  g.beginPath()
  g.moveTo(b, hw * 0.1)
  g.lineTo(b, top - tl * 0.12)
  g.lineTo(hw * 0.05, -len)
  g.lineTo(a, top - tl * 0.2)
  g.moveTo(hw, 0)
  g.lineTo(hw, top)
  g.lineTo(hw * 0.05, -len)
  g.stroke()
  g.globalAlpha = 0.25
  g.beginPath()
  g.moveTo(a, hw * 0.12)
  g.lineTo(a, top - tl * 0.2)
  g.stroke()
  g.globalAlpha = 1
  g.restore()
}

/**
 * Aglomerado: `n` cristais saindo de (x, y) em leque em volta de `ang`, os
 * de trás menores e mais escuros (pintados primeiro).
 */
export function paintCluster(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  spread: number,
  n: number,
  size: number,
  r: () => number,
  tones: readonly CrystalTone[] = TONES
): void {
  for (let i = 0; i < n; i++) {
    const depth = i / Math.max(1, n - 1)
    const tone = tones[Math.min(tones.length - 1, Math.floor(depth * tones.length))]
    const len = size * (0.45 + r() * 0.55) * (0.7 + depth * 0.5)
    const wid = len * (0.18 + r() * 0.14)
    const a = ang + (r() - 0.5) * spread * (1.2 - depth * 0.5)
    const ox = (r() - 0.5) * size * 0.25
    paintCrystal(g, x + ox, y + r() * size * 0.05, a, len, wid, tone, r() < 0.22)
  }
}
