import { makeSprite, type Sprite } from './sceneSprite'

/**
 * O punho do colosso do marco 50 visto de frente (os nós vindo na câmera),
 * pintado uma vez: antebraço sumindo atrás, quatro dedos dobrados em três
 * facetas cada (nó aceso, falange do meio, ponta dobrada na sombra), gemas de
 * cristal cravadas nos nós, o polegar fechando por cima e os vãos acesos em
 * magenta. Coordenadas em frações de `s` (a largura do punho).
 */

/** Dedos: centro x, topo do nó e largura (o do meio mais alto). */
const FINGERS = [
  { x: -0.37, y: -0.34, w: 0.235 },
  { x: -0.125, y: -0.43, w: 0.25 },
  { x: 0.125, y: -0.4, w: 0.245 },
  { x: 0.36, y: -0.3, w: 0.225 }
] as const

function poly(g: CanvasRenderingContext2D, pts: readonly number[], s: number): void {
  g.beginPath()
  g.moveTo(pts[0] * s, pts[1] * s)
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] * s, pts[i + 1] * s)
  g.closePath()
}

/** Degradê vertical entre y0 e y1 (frações de s). */
function vgrad(g: CanvasRenderingContext2D, s: number, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const gr = g.createLinearGradient(0, y0 * s, 0, y1 * s)
  gr.addColorStop(0, a)
  gr.addColorStop(1, b)
  return gr
}

function fillPoly(g: CanvasRenderingContext2D, pts: readonly number[], s: number, fill: string | CanvasGradient): void {
  poly(g, pts, s)
  g.fillStyle = fill
  g.fill()
}

function edge(g: CanvasRenderingContext2D, color: string, width: number, alpha: number): void {
  g.strokeStyle = color
  g.lineWidth = width
  g.globalAlpha = alpha
  g.stroke()
  g.globalAlpha = 1
}

/** Gema de cristal vista de frente: hexágono com seis facetas e o miolo de gelo. */
function gem(g: CanvasRenderingContext2D, x: number, y: number, rad: number, pink: boolean): void {
  const tones = pink
    ? ['#fbcfe8', '#db2777', '#f9a8d4', '#831843', '#f472b6', '#be185d']
    : ['#e0f2fe', '#6d28d9', '#ddd6fe', '#3b0764', '#c4b5fd', '#5b21b6']
  for (let k = 0; k < 6; k++) {
    const a0 = -Math.PI / 2 + (k * Math.PI) / 3
    const a1 = a0 + Math.PI / 3
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a0) * rad, y + Math.sin(a0) * rad * 0.85)
    g.lineTo(x + Math.cos(a1) * rad, y + Math.sin(a1) * rad * 0.85)
    g.closePath()
    g.fillStyle = tones[k]
    g.fill()
  }
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(x - rad * 0.15, y - rad * 0.2, rad * 0.18, 0, Math.PI * 2)
  g.fill()
}

/** Contorno arredondado de um dedo dobrado: nó em cúpula, lados que afinam e a ponta redonda. */
function fingerPath(g: CanvasRenderingContext2D, s: number, f: (typeof FINGERS)[number]): void {
  const l = (f.x - f.w / 2) * s
  const r = (f.x + f.w / 2) * s
  const y = f.y * s
  const bot = (f.y + 0.52) * s
  g.beginPath()
  g.moveTo(l, y + f.w * 0.42 * s)
  g.quadraticCurveTo(l, y, f.x * s, y)
  g.quadraticCurveTo(r, y, r, y + f.w * 0.42 * s)
  g.lineTo(r - f.w * 0.06 * s, bot - f.w * 0.3 * s)
  g.quadraticCurveTo(r - f.w * 0.08 * s, bot, f.x * s, bot)
  g.quadraticCurveTo(l + f.w * 0.08 * s, bot, l + f.w * 0.06 * s, bot - f.w * 0.3 * s)
  g.closePath()
}

function paintFinger(g: CanvasRenderingContext2D, s: number, f: (typeof FINGERS)[number], pink: boolean): void {
  // Volume: luz de cima à esquerda (gelo), sombra fria embaixo.
  const lx = (f.x - f.w * 0.2) * s
  const ly = (f.y + 0.06) * s
  const shade = g.createRadialGradient(lx, ly, 0, lx, ly, f.w * 2.4 * s)
  shade.addColorStop(0, '#c4b5fd')
  shade.addColorStop(0.25, '#6d28d9')
  shade.addColorStop(0.6, '#2e1065')
  shade.addColorStop(1, '#0b0a24')
  fingerPath(g, s, f)
  g.fillStyle = shade
  g.fill()
  edge(g, '#e0f2fe', s * 0.008, 0.7)
  // Dobra entre o nó e a falange do meio (vinco escuro curvo).
  g.beginPath()
  g.moveTo((f.x - f.w * 0.46) * s, (f.y + 0.22) * s)
  g.quadraticCurveTo(f.x * s, (f.y + 0.27) * s, (f.x + f.w * 0.46) * s, (f.y + 0.22) * s)
  edge(g, '#0b0a24', s * 0.014, 0.9)
  // Brilho de gelo na cúpula do nó.
  g.beginPath()
  g.ellipse((f.x - f.w * 0.12) * s, (f.y + 0.05) * s, f.w * 0.22 * s, f.w * 0.09 * s, -0.3, 0, Math.PI * 2)
  g.fillStyle = '#ede9fe'
  g.globalAlpha = 0.7
  g.fill()
  g.globalAlpha = 1
  gem(g, f.x * s, (f.y + 0.13) * s, f.w * 0.24 * s, pink)
}

function paintFist(g: CanvasRenderingContext2D, s: number): void {
  g.lineJoin = 'round'
  // Antebraço sumindo atrás (para baixo e para a direita) e as costas da mão.
  fillPoly(g, [-0.32, 0.2, 0.36, 0.16, 0.62, 0.8, 0.02, 0.86], s, vgrad(g, s, 0.2, 0.86, '#1b0d3a', '#05020c'))
  edge(g, '#6d28d9', s * 0.01, 0.6)
  g.beginPath()
  g.ellipse(0, -0.02 * s, 0.5 * s, 0.32 * s, 0, 0, Math.PI * 2)
  g.fillStyle = '#0a0418'
  g.fill()
  FINGERS.forEach((f, i) => paintFinger(g, s, f, i % 2 === 1))
  // Polegar fechando por cima das pontas (curvo, a ponta redonda e a unha de cristal).
  g.beginPath()
  g.moveTo(-0.6 * s, 0.06 * s)
  g.quadraticCurveTo(-0.2 * s, 0.04 * s, 0.1 * s, 0.16 * s)
  g.quadraticCurveTo(0.24 * s, 0.24 * s, 0.12 * s, 0.36 * s)
  g.quadraticCurveTo(-0.2 * s, 0.44 * s, -0.54 * s, 0.34 * s)
  g.closePath()
  g.fillStyle = vgrad(g, s, 0.04, 0.42, '#7c4dcc', '#140b33')
  g.fill()
  edge(g, '#e0f2fe', s * 0.009, 0.75)
  g.beginPath()
  g.ellipse(0.06 * s, 0.24 * s, 0.07 * s, 0.05 * s, 0.5, 0, Math.PI * 2)
  g.fillStyle = '#c4b5fd'
  g.fill()
  // Vãos entre os dedos acesos (luz quente por dentro).
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  g.beginPath()
  for (let i = 0; i < FINGERS.length - 1; i++) {
    const x = (FINGERS[i].x + FINGERS[i].w / 2 + FINGERS[i + 1].x - FINGERS[i + 1].w / 2) / 2
    g.moveTo(x * s, Math.max(FINGERS[i].y, FINGERS[i + 1].y) * s + s * 0.08)
    g.lineTo(x * s, 0.12 * s)
  }
  edge(g, '#ec4899', s * 0.016, 0.85)
  g.globalCompositeOperation = 'source-over'
}

/** O punho (centro em 0,0), `s` px de largura. */
export function fistSprite(s: number): Sprite {
  return makeSprite(-0.64 * s, -0.5 * s, 1.3 * s, 1.4 * s, 1, (g) => paintFist(g, s))
}
