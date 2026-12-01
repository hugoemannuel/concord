import { drawGlow, hexA, sparkle } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import { aberrationAt, DUST_FROM, numberGlowAt, numberPose, REVEAL_AT } from './lumenTimeline'

/**
 * O 70 lapidado: o número em facetas (degradê de diamante com um mosaico de
 * triângulos claros e escuros por cima) é pré-desenhado uma vez; a cada
 * quadro só um canvas de trabalho do tamanho dele recebe a faixa de
 * arco-íris correndo por dentro. Cópias vermelha e ciano fazem a aberração
 * cromática dos impactos.
 */

const FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
const RES = 1.5
const RAINBOW = ['#ff4d6d', '#ff9f43', '#ffe066', '#5cff9d', '#4dd8ff', '#5b7cff', '#b86bff']

interface Work {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
}

export interface LumenNumber {
  text: string
  font: string
  W: number
  H: number
  base: Sprite
  red: Sprite
  cyan: Sprite
  band: Sprite
  work: Work | null
  plate: CanvasGradient
  /** Sem canvas de trabalho: degradê no contexto da cena. */
  flat: CanvasGradient
}

function setFont(g: CanvasRenderingContext2D, font: string, fontPx: number): void {
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if ('letterSpacing' in g) g.letterSpacing = `${-0.025 * fontPx}px`
}

function paintBase(
  g: CanvasRenderingContext2D,
  n: { text: string; font: string; W: number; H: number },
  fontPx: number,
  r: () => number
): void {
  setFont(g, n.font, fontPx)
  const fill = g.createLinearGradient(0, n.H / 2 - fontPx * 0.4, 0, n.H / 2 + fontPx * 0.4)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(0.35, '#cffafe')
  fill.addColorStop(0.7, '#67e8f9')
  fill.addColorStop(1, '#0e7490')
  g.lineJoin = 'round'
  g.lineWidth = fontPx * 0.05
  g.strokeStyle = '#ecfeff'
  g.strokeText(n.text, n.W / 2, n.H / 2)
  g.fillStyle = fill
  g.fillText(n.text, n.W / 2, n.H / 2)
  // Mosaico de facetas: grade torta de triângulos claros e escuros, só dentro do número.
  g.globalCompositeOperation = 'source-atop'
  const cols = 9
  const rows = 6
  const pts: number[] = []
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= cols; x++) {
      const jx = x > 0 && x < cols ? (r() - 0.5) * 0.7 : 0
      const jy = y > 0 && y < rows ? (r() - 0.5) * 0.7 : 0
      pts.push(((x + jx) / cols) * n.W, ((y + jy) / rows) * n.H)
    }
  }
  const at = (x: number, y: number): number => (y * (cols + 1) + x) * 2
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const quad = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]
      const flip = r() < 0.5
      const tris = flip
        ? [
            [quad[0], quad[1], quad[2]],
            [quad[0], quad[2], quad[3]]
          ]
        : [
            [quad[0], quad[1], quad[3]],
            [quad[1], quad[2], quad[3]]
          ]
      for (const tri of tris) {
        const v = r()
        g.fillStyle = v < 0.5 ? hexA('#ffffff', 0.08 + v * 0.4) : hexA('#06303c', (v - 0.5) * 0.45)
        g.beginPath()
        g.moveTo(pts[tri[0]], pts[tri[0] + 1])
        g.lineTo(pts[tri[1]], pts[tri[1] + 1])
        g.lineTo(pts[tri[2]], pts[tri[2] + 1])
        g.closePath()
        g.fill()
        g.strokeStyle = 'rgba(255,255,255,.35)'
        g.lineWidth = 1
        g.stroke()
      }
    }
  }
  g.globalCompositeOperation = 'source-over'
}

function paintTint(
  g: CanvasRenderingContext2D,
  n: { text: string; font: string; W: number; H: number },
  fontPx: number,
  color: string
): void {
  setFont(g, n.font, fontPx)
  g.fillStyle = color
  g.fillText(n.text, n.W / 2, n.H / 2)
}

function paintBand(g: CanvasRenderingContext2D, bw: number, H: number): void {
  const grad = g.createLinearGradient(0, 0, bw, 0)
  RAINBOW.forEach((c, i) => grad.addColorStop(i / (RAINBOW.length - 1), hexA(c, 0.85)))
  g.fillStyle = grad
  g.fillRect(0, 0, bw, H)
}

export function makeLumenNumber(
  st: LumenStage,
  level: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): LumenNumber {
  const text = String(level)
  const font = `700 ${st.fontPx}px ${FONT}`
  const W = Math.ceil(st.fontPx * (0.62 * text.length + 0.5))
  const H = Math.ceil(st.fontPx * 1.35)
  const n = { text, font, W, H }
  const base = makeSprite(0, 0, W, H, RES, (g) => paintBase(g, n, st.fontPx, r))
  const red = makeSprite(0, 0, W, H, 1, (g) => paintTint(g, n, st.fontPx, '#ff2d55'))
  const cyan = makeSprite(0, 0, W, H, 1, (g) => paintTint(g, n, st.fontPx, '#22e5ff'))
  const band = makeSprite(0, 0, W * 0.9, H, 0.5, (g) => paintBand(g, W * 0.9, H))
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * RES)
  canvas.height = Math.ceil(H * RES)
  const g = canvas.getContext('2d')
  if (g) g.setTransform(RES, 0, 0, RES, 0, 0)
  const plate = c0.createRadialGradient(st.cx, st.ny, 0, st.cx, st.ny, st.fontPx * 1.5)
  plate.addColorStop(0, 'rgba(1,12,20,.5)')
  plate.addColorStop(0.45, 'rgba(1,12,20,.3)')
  plate.addColorStop(0.75, 'rgba(1,12,20,.1)')
  plate.addColorStop(1, 'rgba(1,12,20,0)')
  const flat = c0.createLinearGradient(0, st.ny - st.fontPx * 0.4, 0, st.ny + st.fontPx * 0.4)
  flat.addColorStop(0, '#ffffff')
  flat.addColorStop(1, '#22d3ee')
  return { text, font, W, H, base, red, cyan, band, work: g ? { canvas, g } : null, plate, flat }
}

/** O arco-íris correndo por dentro do número (faixa inclinada, em loop). */
function paintWork(w: Work, num: LumenNumber, t: number): void {
  const { g } = w
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  g.clearRect(0, 0, num.W, num.H)
  if (num.base.canvas) g.drawImage(num.base.canvas, 0, 0, num.W, num.H)
  if (!num.band.canvas) return
  g.globalCompositeOperation = 'source-atop'
  const span = num.W + num.band.w
  const x = ((t * 0.32) % span) - num.band.w
  g.save()
  g.translate(x, 0)
  g.transform(1, 0, -0.45, 1, num.H * 0.45, 0)
  g.globalAlpha = 0.5
  g.drawImage(num.band.canvas, 0, 0, num.band.w, num.H)
  g.restore()
  g.globalCompositeOperation = 'source-over'
}

function drawTint(
  ctx: CanvasRenderingContext2D,
  sp: Sprite,
  num: LumenNumber,
  dx: number,
  a: number
): void {
  if (!sp.canvas || a <= 0.01) return
  ctx.globalAlpha = a
  ctx.drawImage(sp.canvas, -num.W / 2 + dx, -num.H / 2, num.W, num.H)
}

const TWINKLE = [
  [-0.36, -0.33],
  [0.42, -0.3],
  [0.08, 0.31],
  [-0.12, -0.05]
] as const

export function drawLumenNumber(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  num: LumenNumber,
  t: number,
  fade: number
): void {
  const pose = numberPose(t)
  const alpha = pose.alpha * fade
  if (alpha <= 0.002) return
  const y = st.ny - pose.lift
  const glow = numberGlowAt(t)
  ctx.globalAlpha = alpha * (t >= REVEAL_AT ? 1 : 0.4)
  ctx.fillStyle = num.plate
  ctx.fillRect(st.cx - st.fontPx * 1.5, st.ny - st.fontPx * 1.5, st.fontPx * 3, st.fontPx * 3)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#22d3ee', st.cx, y, st.fontPx * (1.1 + 0.5 * glow), (0.3 + 0.45 * glow) * alpha)
  ctx.save()
  ctx.translate(st.cx, y)
  ctx.scale(pose.scale, pose.scale)
  const ab = aberrationAt(t) * st.unit
  drawTint(ctx, num.red, num, -ab, 0.8 * alpha * Math.min(1, ab / 4))
  drawTint(ctx, num.cyan, num, ab, 0.8 * alpha * Math.min(1, ab / 4))
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = alpha
  if (num.work) {
    paintWork(num.work, num, t)
    ctx.drawImage(num.work.canvas, -num.W / 2, -num.H / 2, num.W, num.H)
  } else {
    ctx.font = num.font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.translate(0, -st.ny)
    ctx.fillStyle = num.flat
    ctx.fillText(num.text, 0, st.ny)
  }
  ctx.restore()
  // O save foi feito em 'lighter': volta ao normal (a pedra vem por cima).
  ctx.globalCompositeOperation = 'source-over'
  if (glow > 0.01) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.save()
    ctx.translate(st.cx, y)
    ctx.scale(pose.scale, pose.scale)
    drawTint(ctx, num.base, num, 0, glow * 0.4 * alpha)
    ctx.restore()
    ctx.globalCompositeOperation = 'source-over'
  }
  // Cintilar: estrelinhas nas pontas das facetas, uma de cada vez.
  if (t > DUST_FROM) {
    for (let i = 0; i < TWINKLE.length; i++) {
      const ph = ((t - DUST_FROM) * 0.0022 + i * 0.27) % 1
      const s = Math.sin(ph * Math.PI)
      sparkle(
        ctx,
        st.cx + TWINKLE[i][0] * num.W * pose.scale,
        y + TWINKLE[i][1] * st.fontPx * 1.6 * pose.scale,
        st.fontPx * 0.16 * s * s,
        '#ffffff',
        alpha,
        t * 0.002 + i
      )
    }
  }
  ctx.globalAlpha = 1
}
