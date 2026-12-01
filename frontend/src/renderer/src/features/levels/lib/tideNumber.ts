import { drawGlow, easeOut, prog, sparkle, window4 } from './sceneKit'
import type { Sprite } from './sceneSprite'
import { CAUSTIC_TILE } from './tideDeepArt'
import type { TideStage } from './tideStage'
import { SWEEP_FROM, SWEEP_TO, TIDE_TITLE_MS, titlePop } from './tideTimeline'

/**
 * O número de água do marco 40: o degradê de safira com as cáusticas
 * correndo por dentro e a varrida de brilho, montado a cada quadro num canvas
 * de trabalho do tamanho do número (alocado uma vez) e copiado para a cena.
 * Escorre água pela base nos primeiros segundos. Entra igual ao título em DOM.
 */

const FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
const DRIP_FROM = TIDE_TITLE_MS + 80
const DRIP_TO = 3300
const DRIP_CYCLE = 950
/** Resolução do canvas de trabalho (nítido também em telas 1,5×). */
const RES = 1.5

interface Work {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  fill: CanvasGradient
  sweep: CanvasGradient
  caustic: CanvasPattern | null
}

export interface TideNumber {
  text: string
  font: string
  /** Tamanho do canvas de trabalho (px). */
  W: number
  H: number
  work: Work | null
  /** Sem canvas de trabalho: degradê no contexto da cena. */
  flat: CanvasGradient
  plate: CanvasGradient
  /** Onde a água pinga (coordenadas do canvas de trabalho). */
  drips: Float32Array
}

function fillStops(grad: CanvasGradient): void {
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.32, '#cfe6ff')
  grad.addColorStop(0.68, '#60a5fa')
  grad.addColorStop(1, '#1d4ed8')
}

function makeWork(
  font: string,
  W: number,
  H: number,
  fontPx: number,
  caustic: Sprite
): Work | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * RES)
  canvas.height = Math.ceil(H * RES)
  const g = canvas.getContext('2d')
  if (!g) return null
  g.setTransform(RES, 0, 0, RES, 0, 0)
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if ('letterSpacing' in g) g.letterSpacing = `${-0.025 * fontPx}px`
  const fill = g.createLinearGradient(0, H / 2 - fontPx * 0.4, 0, H / 2 + fontPx * 0.4)
  fillStops(fill)
  const bw = fontPx * 0.35
  const sweep = g.createLinearGradient(-bw, 0, bw, 0)
  sweep.addColorStop(0, 'rgba(255,255,255,0)')
  sweep.addColorStop(0.5, 'rgba(255,255,255,.95)')
  sweep.addColorStop(1, 'rgba(255,255,255,0)')
  const pattern = caustic.canvas ? g.createPattern(caustic.canvas, 'repeat') : null
  return { canvas, g, fill, sweep, caustic: pattern }
}

/** Pontos da base dos algarismos (onde a água pinga), lidos do número desenhado. */
function findDrips(work: Work | null, text: string, W: number, H: number, n: number): Float32Array {
  const out = new Float32Array(n * 2)
  if (n === 0) return out
  const found: number[] = []
  if (work) {
    work.g.fillStyle = '#fff'
    work.g.fillText(text, W / 2, H / 2)
    const cw = work.canvas.width
    const ch = work.canvas.height
    const data = work.g.getImageData(0, 0, cw, ch).data as Uint8ClampedArray | undefined
    const step = Math.max(2, Math.round(cw / 60))
    for (let x = 0; data && x < cw; x += step) {
      for (let y = ch - 1; y >= 0; y--) {
        if (data[(y * cw + x) * 4 + 3] > 160) {
          found.push(x / RES, y / RES)
          break
        }
      }
    }
    work.g.clearRect(0, 0, W, H)
  }
  for (let i = 0; i < n; i++) {
    const k = found.length ? Math.floor(((i + 0.5) / n) * (found.length / 2)) * 2 : -1
    out[i * 2] = k >= 0 ? found[k] : W * (0.2 + (0.6 * i) / Math.max(1, n - 1))
    out[i * 2 + 1] = k >= 0 ? found[k + 1] : H * 0.82
  }
  return out
}

export function makeTideNumber(
  st: TideStage,
  level: number,
  drips: number,
  caustic: Sprite,
  c0: CanvasRenderingContext2D
): TideNumber {
  const text = String(level)
  const font = `700 ${st.fontPx}px ${FONT}`
  const W = Math.ceil(st.fontPx * (0.62 * text.length + 0.5))
  const H = Math.ceil(st.fontPx * 1.35)
  const work = makeWork(font, W, H, st.fontPx, caustic)
  const flat = c0.createLinearGradient(0, st.ny - st.fontPx * 0.4, 0, st.ny + st.fontPx * 0.4)
  fillStops(flat)
  const plate = c0.createRadialGradient(
    st.cx,
    st.ny,
    st.fontPx * 0.2,
    st.cx,
    st.ny,
    st.fontPx * 1.15
  )
  plate.addColorStop(0, 'rgba(1,10,36,.45)')
  plate.addColorStop(1, 'rgba(1,10,36,0)')
  return { text, font, W, H, work, flat, plate, drips: findDrips(work, text, W, H, drips) }
}

/** Monta o quadro do número no canvas de trabalho: contorno, degradê, cáusticas e brilho. */
function paintWork(w: Work, num: TideNumber, fontPx: number, t: number): void {
  const { g } = w
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  g.clearRect(0, 0, num.W, num.H)
  g.lineJoin = 'round'
  g.lineWidth = fontPx * 0.045
  g.strokeStyle = '#bfdbfe'
  g.strokeText(num.text, num.W / 2, num.H / 2)
  g.fillStyle = w.fill
  g.fillText(num.text, num.W / 2, num.H / 2)
  g.globalCompositeOperation = 'source-atop'
  if (w.caustic) {
    g.save()
    g.translate(
      ((t * 0.03) % CAUSTIC_TILE) - CAUSTIC_TILE,
      ((t * 0.02) % CAUSTIC_TILE) - CAUSTIC_TILE
    )
    g.globalAlpha = 0.55
    g.fillStyle = w.caustic
    g.fillRect(0, 0, num.W + CAUSTIC_TILE * 2, num.H + CAUSTIC_TILE * 2)
    g.restore()
  }
  const sweep = prog(t, SWEEP_FROM, SWEEP_TO)
  if (sweep > 0 && sweep < 1) {
    g.save()
    g.translate(-fontPx * 0.5 + sweep * (num.W + fontPx), 0)
    g.transform(1, 0, -0.35, 1, 0, 0)
    g.fillStyle = w.sweep
    g.fillRect(-fontPx * 0.35, -num.H, fontPx * 0.7, num.H * 3)
    g.restore()
  }
  g.globalCompositeOperation = 'source-over'
}

/** Água escorrendo da base: um fio que cresce, solta a gota e recomeça. */
function drawDrips(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  num: TideNumber,
  t: number,
  s: number,
  lift: number,
  fade: number
): void {
  const a = fade * (1 - prog(t, DRIP_TO - 400, DRIP_TO))
  if (t < DRIP_FROM || a <= 0) return
  ctx.strokeStyle = '#bfe0ff'
  ctx.fillStyle = '#dbeafe'
  ctx.lineCap = 'round'
  ctx.lineWidth = 2.4 * st.unit
  ctx.globalAlpha = 0.85 * a
  for (let i = 0; i < num.drips.length; i += 2) {
    const lt = (t - DRIP_FROM + i * 97) % DRIP_CYCLE
    const x = st.cx + (num.drips[i] - num.W / 2) * s
    const y = st.ny - lift + (num.drips[i + 1] - num.H / 2) * s - 2
    const grow = Math.min(1, lt / 450) * 18 * st.unit
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y + grow)
    ctx.stroke()
    const fall = lt > 450 ? 0.0011 * (lt - 450) ** 2 * st.unit : 0
    ctx.beginPath()
    ctx.arc(x, y + grow + fall, 2.6 * st.unit, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/** O número rompe a água: clarão e um anel de luz que corre para fora. */
export function drawTitleBurst(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  fade: number
): void {
  const p = prog(t, TIDE_TITLE_MS, TIDE_TITLE_MS + 800)
  if (p <= 0 || p >= 1) return
  ctx.globalCompositeOperation = 'lighter'
  const flash = window4(
    t,
    TIDE_TITLE_MS,
    TIDE_TITLE_MS + 60,
    TIDE_TITLE_MS + 90,
    TIDE_TITLE_MS + 500
  )
  drawGlow(ctx, '#bfdbfe', st.cx, st.ny, st.fontPx * 1.8, 0.7 * flash * fade)
  const radius = st.ringX * (0.35 + 1.5 * easeOut(p))
  ctx.strokeStyle = '#dbeafe'
  ctx.globalAlpha = (1 - p) * 0.8 * fade
  ctx.lineWidth = (12 * (1 - p) + 1) * st.unit
  ctx.beginPath()
  ctx.ellipse(st.cx, st.ny, radius, radius * 0.62, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawTideNumber(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  num: TideNumber,
  t: number,
  fade: number
): void {
  const pop = titlePop(t)
  const alpha = pop.alpha * fade
  if (alpha <= 0.002) return
  ctx.globalAlpha = alpha
  ctx.fillStyle = num.plate
  ctx.fillRect(st.cx - st.fontPx * 1.2, st.ny - st.fontPx * 1.2, st.fontPx * 2.4, st.fontPx * 2.4)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#3b82f6', st.cx, st.ny - pop.lift, st.fontPx * 1.25, 0.55 * alpha)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(st.cx, st.ny - pop.lift)
  ctx.scale(pop.scale, pop.scale)
  ctx.globalAlpha = alpha
  if (num.work) {
    paintWork(num.work, num, st.fontPx, t)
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
  drawDrips(ctx, st, num, t, pop.scale, pop.lift, alpha)
  const glint = prog(t, SWEEP_TO - 150, SWEEP_TO + 350)
  if (glint > 0 && glint < 1) {
    sparkle(
      ctx,
      st.cx + num.W * 0.36,
      st.ny - st.fontPx * 0.36,
      st.fontPx * 0.22 * Math.sin(glint * Math.PI),
      '#ffffff',
      alpha,
      t * 0.002
    )
  }
  ctx.globalAlpha = 1
}
