import { paintCluster, paintCrystal, TONES } from './geodeCrystal'
import { makeSprite, type Sprite } from './sceneSprite'

/**
 * Peças do colosso do marco 50 (pintadas uma vez): o guardião facetado de
 * rocha escura com veios acesos e cristais brotando dos ombros, e o punho de
 * cristal que vem na direção da câmera. Desenhado numa caixa de 1×1 (x de
 * -0,5 a 0,5; y de 0 = topo da cabeça para baixo), escalada na montagem.
 */

/** Polígonos do corpo (x, y alternados) e o tom de cada um (0 escuro – 1 claro). */
const BODY: readonly { pts: number[]; tone: number }[] = [
  // Braços caídos dos lados.
  { pts: [-0.56, 0.36, -0.42, 0.42, -0.46, 0.78, -0.62, 0.72], tone: 0.12 },
  { pts: [0.56, 0.36, 0.42, 0.42, 0.46, 0.78, 0.62, 0.72], tone: 0.55 },
  // Peito e barriga em placas.
  { pts: [-0.2, 0.37, 0, 0.4, 0, 0.62, -0.38, 0.6, -0.42, 0.42], tone: 0.4 },
  { pts: [0.2, 0.37, 0, 0.4, 0, 0.62, 0.38, 0.6, 0.42, 0.42], tone: 0.68 },
  { pts: [-0.38, 0.6, 0, 0.62, 0, 0.92, -0.33, 0.9], tone: 0.22 },
  { pts: [0.38, 0.6, 0, 0.62, 0, 0.92, 0.33, 0.9], tone: 0.45 },
  // Trapézio (a cabeça afunda entre os ombros).
  { pts: [-0.13, 0.29, 0.13, 0.29, 0.21, 0.38, -0.21, 0.38], tone: 0.08 },
  // Ombreiras enormes, mais altas que a cabeça.
  { pts: [-0.12, 0.31, -0.2, 0.17, -0.36, 0.12, -0.53, 0.2, -0.57, 0.37, -0.42, 0.43, -0.2, 0.39], tone: 0.28 },
  { pts: [-0.2, 0.17, -0.36, 0.12, -0.53, 0.2, -0.32, 0.25], tone: 0.5 },
  { pts: [0.12, 0.31, 0.2, 0.17, 0.36, 0.12, 0.53, 0.2, 0.57, 0.37, 0.42, 0.43, 0.2, 0.39], tone: 0.62 },
  { pts: [0.2, 0.17, 0.36, 0.12, 0.53, 0.2, 0.32, 0.25], tone: 0.92 },
  // Cabeça pequena e afundada: crânio de lascas e queixo.
  { pts: [-0.05, 0.17, 0, 0.155, 0, 0.24, -0.085, 0.245, -0.08, 0.2], tone: 0.35 },
  { pts: [0, 0.155, 0.05, 0.17, 0.08, 0.2, 0.085, 0.245, 0, 0.24], tone: 0.72 },
  { pts: [-0.085, 0.245, 0, 0.24, 0, 0.33, -0.045, 0.315], tone: 0.18 },
  { pts: [0, 0.24, 0.085, 0.245, 0.045, 0.315, 0, 0.33], tone: 0.42 },
  // Sobrancelha pesada (os olhos acendem na sombra dela).
  { pts: [-0.095, 0.222, 0, 0.252, 0.095, 0.222, 0.075, 0.266, 0, 0.27, -0.075, 0.266], tone: 0 }
]

/** Veios de luz pelo corpo (rachaduras acesas). */
const VEINS: readonly number[][] = [
  [0, 0.4, 0.02, 0.5, -0.03, 0.6, 0.01, 0.72, -0.02, 0.9],
  [-0.2, 0.39, -0.24, 0.48, -0.2, 0.58, -0.26, 0.7],
  [0.2, 0.39, 0.25, 0.5, 0.21, 0.6, 0.27, 0.72],
  [-0.36, 0.13, -0.38, 0.22, -0.46, 0.3, -0.44, 0.4],
  [0.36, 0.13, 0.4, 0.22, 0.47, 0.32, 0.45, 0.4]
]

function poly(g: CanvasRenderingContext2D, pts: readonly number[], S: number): void {
  g.beginPath()
  g.moveTo(pts[0] * S, pts[1] * S)
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] * S, pts[i + 1] * S)
  g.closePath()
}

const SHADES = ['#05020a', '#0b0416', '#120725', '#1b0b34', '#251044', '#321758']

function paintBody(g: CanvasRenderingContext2D, S: number, r: () => number): void {
  // Juba de cristal atrás da cabeça (leque largo, nada de orelhas).
  paintCluster(g, 0, 0.3 * S, 0, 2.2, 11, S * 0.26, r, [TONES[0], TONES[0], TONES[1]])
  for (const p of BODY) {
    poly(g, p.pts, S)
    const shade = Math.min(SHADES.length - 1, Math.floor(p.tone * SHADES.length))
    const grad = g.createLinearGradient(0, p.pts[1] * S - S * 0.1, 0, p.pts[1] * S + S * 0.25)
    grad.addColorStop(0, SHADES[Math.min(SHADES.length - 1, shade + 1)])
    grad.addColorStop(1, SHADES[Math.max(0, shade - 1)])
    g.fillStyle = grad
    g.fill()
    // Granulado de rocha e brilhos de cristal na face.
    g.save()
    g.clip()
    for (let i = 0; i < 90; i++) {
      g.globalAlpha = 0.15 + r() * 0.35
      g.fillStyle = i % 7 === 0 ? '#c084fc' : i % 2 ? '#3b1a5c' : '#000000'
      const q = S * (0.002 + r() * 0.004)
      g.fillRect((p.pts[0] + (r() - 0.5) * 0.5) * S, (p.pts[1] + r() * 0.3) * S, q, q)
    }
    g.restore()
    g.globalAlpha = 1
    poly(g, p.pts, S)
    g.lineJoin = 'round'
    g.lineWidth = S * (p.tone > 0.6 ? 0.004 : 0.003)
    g.strokeStyle = p.tone > 0.6 ? '#c4b5fd' : '#5b21b6'
    g.globalAlpha = 0.25 + p.tone * 0.4
    g.stroke()
    g.globalAlpha = 1
  }
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (const v of VEINS) {
    g.beginPath()
    g.moveTo(v[0] * S, v[1] * S)
    for (let i = 2; i < v.length; i += 2) g.lineTo(v[i] * S, v[i + 1] * S)
    g.strokeStyle = '#7e22ce'
    g.globalAlpha = 0.5
    g.lineWidth = S * 0.014
    g.stroke()
    g.strokeStyle = '#f0abfc'
    g.globalAlpha = 0.9
    g.lineWidth = S * 0.0035
    g.stroke()
  }
  g.globalAlpha = 1
  // O tronco some na sombra para baixo (o olho vai para a cabeça e os ombros).
  g.globalCompositeOperation = 'source-atop'
  const dark = g.createLinearGradient(0, 0.42 * S, 0, 0.78 * S)
  dark.addColorStop(0, 'rgba(5,1,10,0)')
  dark.addColorStop(1, 'rgba(5,1,10,.97)')
  g.fillStyle = dark
  g.fillRect(-0.7 * S, 0.42 * S, 1.4 * S, 0.6 * S)
  g.globalCompositeOperation = 'source-over'
  // Cristais brotando das ombreiras (a silhueta fica serrilhada e enorme).
  paintCluster(g, -0.37 * S, 0.15 * S, -0.45, 1.1, 8, S * 0.3, r, [TONES[0], TONES[1], TONES[2]])
  paintCluster(g, 0.37 * S, 0.15 * S, 0.45, 1.1, 8, S * 0.3, r, [TONES[0], TONES[1], TONES[2]])
  paintCluster(g, -0.5 * S, 0.24 * S, -1.1, 0.8, 4, S * 0.16, r, [TONES[1], TONES[2]])
  paintCluster(g, 0.5 * S, 0.24 * S, 1.1, 0.8, 4, S * 0.16, r, [TONES[1], TONES[2]])
  // Drusa cobrindo as ombreiras (tufos pequenos espalhados, a pedra vira cristal).
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1
    const x = side * (0.18 + r() * 0.34)
    const y = 0.2 + r() * 0.17
    paintCluster(g, x * S, y * S, side * (0.3 + r() * 0.9), 1.2, 3, S * (0.05 + r() * 0.05), r, [TONES[0], TONES[1]])
  }
}

/** O guardião, numa caixa de `S` px (só a parte de cima: até 0,9 de altura). */
export function colossusSprite(S: number, r: () => number): Sprite {
  return makeSprite(-0.7 * S, -0.12 * S, 1.4 * S, 1.04 * S, 0.45, (g) => paintBody(g, S, r))
}

/** Dedos do punho visto de frente: centro x, topo do nó, largura. */
const FINGERS = [
  { x: -0.36, top: -0.36, w: 0.23 },
  { x: -0.12, top: -0.44, w: 0.24 },
  { x: 0.12, top: -0.42, w: 0.24 },
  { x: 0.35, top: -0.33, w: 0.22 }
] as const

/** Bloco chanfrado (oito lados) de (x0, y0) a (x1, y1). */
function bevel(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: number): void {
  g.beginPath()
  g.moveTo(x0 + c, y0)
  g.lineTo(x1 - c, y0)
  g.lineTo(x1, y0 + c)
  g.lineTo(x1, y1 - c)
  g.lineTo(x1 - c, y1)
  g.lineTo(x0 + c, y1)
  g.lineTo(x0, y1 - c)
  g.lineTo(x0, y0 + c)
  g.closePath()
}

function edge(g: CanvasRenderingContext2D, color: string, width: number, alpha: number): void {
  g.strokeStyle = color
  g.lineWidth = width
  g.globalAlpha = alpha
  g.stroke()
  g.globalAlpha = 1
}

function paintFist(g: CanvasRenderingContext2D, s: number, r: () => number): void {
  g.lineJoin = 'round'
  // Costas da mão e o pulso atrás dos dedos.
  poly(g, [-0.5, -0.3, -0.3, -0.5, 0.3, -0.5, 0.5, -0.28, 0.5, 0.3, 0.25, 0.5, -0.3, 0.5, -0.52, 0.3], s)
  g.fillStyle = '#0b0416'
  g.fill()
  edge(g, '#7e22ce', s * 0.012, 0.8)
  for (const f of FINGERS) {
    const x0 = (f.x - f.w / 2) * s
    const x1 = (f.x + f.w / 2) * s
    // Falange do meio (dobrada para baixo, na sombra) e o nó (de frente, aceso).
    bevel(g, x0, (f.top + 0.26) * s, x1, (f.top + 0.6) * s, s * 0.04)
    g.fillStyle = '#1d0b36'
    g.fill()
    edge(g, '#6d28d9', s * 0.008, 0.9)
    bevel(g, x0, f.top * s, x1, (f.top + 0.3) * s, s * 0.05)
    g.fillStyle = '#3b1764'
    g.fill()
    edge(g, '#d8b4fe', s * 0.01, 0.8)
    // Faceta de cima do nó (luz).
    poly(g, [f.x - f.w * 0.42, f.top + 0.03, f.x + f.w * 0.42, f.top + 0.03, f.x + f.w * 0.3, f.top + 0.12, f.x - f.w * 0.3, f.top + 0.12], s)
    g.fillStyle = '#6b2fa8'
    g.fill()
    paintCrystal(g, f.x * s, (f.top + 0.06) * s, (r() - 0.5) * 0.5, s * (0.14 + r() * 0.08), s * 0.1, TONES[2], r() < 0.5)
  }
  // Polegar atravessando por baixo.
  poly(g, [-0.55, 0.12, -0.05, 0.1, 0.16, 0.18, 0.18, 0.32, -0.05, 0.4, -0.5, 0.36], s)
  g.fillStyle = '#2a1048'
  g.fill()
  edge(g, '#c084fc', s * 0.011, 0.9)
  poly(g, [-0.05, 0.12, 0.15, 0.19, 0.16, 0.3, -0.04, 0.36], s)
  g.fillStyle = '#4c1d7a'
  g.fill()
  // Veios acesos entre os dedos.
  g.globalCompositeOperation = 'lighter'
  g.beginPath()
  for (let i = 0; i < FINGERS.length - 1; i++) {
    const x = (FINGERS[i].x + FINGERS[i + 1].x) / 2
    g.moveTo(x * s, -0.3 * s)
    g.lineTo(x * s, 0.1 * s)
  }
  edge(g, '#e879f9', s * 0.012, 0.8)
  g.globalCompositeOperation = 'source-over'
}

/** O punho (centro em 0,0), `s` px de largura. */
export function fistSprite(s: number, r: () => number): Sprite {
  return makeSprite(-0.62 * s, -0.75 * s, 1.24 * s, 1.3 * s, 1, (g) => paintFist(g, s, r))
}
