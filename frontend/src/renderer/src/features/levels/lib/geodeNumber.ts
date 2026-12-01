import type { GeodeStage } from './geodeStage'
import { makeSprite, type Sprite } from './sceneSprite'

/**
 * O número do marco 50 em duas peças pré-desenhadas: talhado no monólito
 * (canal escuro com a borda acesa) e de cristal facetado (degradê de gelo a
 * ametista, facetas claras e escuras, aresta branca). Mais um canvas de
 * trabalho do tamanho do número para a varrida prismática passar só por
 * dentro dele (alocado uma vez).
 */

const FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"

export interface GeodeNumber {
  text: string
  /** Retângulo do número na tela (centro em cx, ny). */
  x: number
  y: number
  W: number
  H: number
  carved: Sprite
  crystal: Sprite
  work: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; band: CanvasGradient } | null
}

function setFont(g: CanvasRenderingContext2D, fontPx: number): void {
  g.font = `700 ${fontPx}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if ('letterSpacing' in g) g.letterSpacing = `${-0.02 * fontPx}px`
}

function paintCarved(g: CanvasRenderingContext2D, text: string, st: GeodeStage, cx: number, cy: number): void {
  setFont(g, st.fontPx)
  g.lineJoin = 'round'
  g.filter = `blur(${Math.max(1, st.fontPx * 0.03)}px)`
  g.strokeStyle = '#e879f9'
  g.lineWidth = st.fontPx * 0.08
  g.strokeText(text, cx, cy)
  g.filter = 'none'
  g.fillStyle = '#12041f'
  g.fillText(text, cx, cy)
  g.strokeStyle = '#fdf4ff'
  g.lineWidth = Math.max(1, st.fontPx * 0.012)
  g.strokeText(text, cx, cy)
}

/** Facetas: grade de triângulos tremidos, cada um mais claro ou mais escuro. */
function paintFacets(g: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, r: () => number): void {
  const n = 9
  const m = 5
  const px = (i: number, j: number): number => x + (W * (i + (i % n ? (((i * 7 + j * 13) % 10) / 10 - 0.5) * 0.6 : 0))) / n
  const py = (i: number, j: number): number => y + (H * (j + (j % m ? (((i * 11 + j * 5) % 10) / 10 - 0.5) * 0.6 : 0))) / m
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      for (let k = 0; k < 2; k++) {
        g.beginPath()
        g.moveTo(px(i, j), py(i, j))
        g.lineTo(px(i + 1, j + k), py(i + 1, j + k))
        g.lineTo(px(i + k, j + 1), py(i + k, j + 1))
        g.closePath()
        const light = r() < 0.5
        g.globalAlpha = 0.08 + r() * 0.22
        g.fillStyle = light ? '#ffffff' : '#2e1065'
        g.fill()
      }
    }
  }
  g.globalAlpha = 1
}

function paintCrystal(
  g: CanvasRenderingContext2D,
  text: string,
  st: GeodeStage,
  box: { x: number; y: number; W: number; H: number },
  r: () => number
): void {
  const cx = box.x + box.W / 2
  const cy = box.y + box.H / 2
  setFont(g, st.fontPx)
  g.lineJoin = 'round'
  // Contorno escuro por trás (lê sobre qualquer fundo).
  g.strokeStyle = '#1e0738'
  g.lineWidth = st.fontPx * 0.07
  g.strokeText(text, cx, cy)
  const fill = g.createLinearGradient(0, cy - st.fontPx * 0.42, 0, cy + st.fontPx * 0.42)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(0.3, '#f5d0fe')
  fill.addColorStop(0.62, '#c084fc')
  fill.addColorStop(1, '#7e22ce')
  g.fillStyle = fill
  g.fillText(text, cx, cy)
  g.globalCompositeOperation = 'source-atop'
  paintFacets(g, box.x, box.y, box.W, box.H, r)
  // Rosa quente subindo da base.
  const pink = g.createLinearGradient(0, cy, 0, cy + st.fontPx * 0.45)
  pink.addColorStop(0, 'rgba(236,72,153,0)')
  pink.addColorStop(1, 'rgba(236,72,153,.45)')
  g.fillStyle = pink
  g.fillRect(box.x, box.y, box.W, box.H)
  g.globalCompositeOperation = 'source-over'
  g.strokeStyle = '#fdf4ff'
  g.globalAlpha = 0.9
  g.lineWidth = Math.max(1, st.fontPx * 0.012)
  g.strokeText(text, cx, cy)
  g.globalAlpha = 1
}

export function makeGeodeNumber(st: GeodeStage, level: number, r: () => number): GeodeNumber {
  const text = String(level)
  const W = Math.ceil(st.fontPx * (0.62 * text.length + 0.5))
  const H = Math.ceil(st.fontPx * 1.35)
  const box = { x: st.cx - W / 2, y: st.ny - H / 2, W, H }
  const carved = makeSprite(box.x, box.y, W, H, 1.25, (g) => paintCarved(g, text, st, st.cx, st.ny))
  const crystal = makeSprite(box.x, box.y, W, H, 1.25, (g) => paintCrystal(g, text, st, box, r))
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * 1.25)
  canvas.height = Math.ceil(H * 1.25)
  const g = canvas.getContext('2d')
  let work: GeodeNumber['work'] = null
  if (g) {
    g.setTransform(1.25, 0, 0, 1.25, 0, 0)
    const bw = st.fontPx * 0.5
    const band = g.createLinearGradient(-bw, 0, bw, 0)
    band.addColorStop(0, 'rgba(255,255,255,0)')
    band.addColorStop(0.3, 'rgba(244,114,182,.7)')
    band.addColorStop(0.5, 'rgba(255,255,255,.95)')
    band.addColorStop(0.7, 'rgba(165,243,252,.7)')
    band.addColorStop(1, 'rgba(255,255,255,0)')
    work = { canvas, g, band }
  }
  return { text, x: box.x, y: box.y, W, H, carved, crystal, work }
}

/** O número de cristal com a varrida prismática em `sweep` (0–1; fora disso, sem varrida). */
export function drawCrystalNumber(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  num: GeodeNumber,
  sweep: number,
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.globalAlpha = alpha
  const sp = num.crystal
  if (sweep <= 0 || sweep >= 1 || !num.work || !sp.canvas) {
    if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
    else sp.paint(ctx)
    ctx.globalAlpha = 1
    return
  }
  const { g, band, canvas } = num.work
  g.globalCompositeOperation = 'source-over'
  g.clearRect(0, 0, num.W, num.H)
  g.drawImage(sp.canvas, 0, 0, num.W, num.H)
  g.globalCompositeOperation = 'source-atop'
  g.save()
  g.translate(-st.fontPx * 0.6 + sweep * (num.W + st.fontPx * 1.2), 0)
  g.transform(1, 0, -0.4, 1, 0, 0)
  g.fillStyle = band
  g.fillRect(-st.fontPx * 0.5, -num.H, st.fontPx, num.H * 3)
  g.restore()
  g.globalCompositeOperation = 'source-over'
  ctx.drawImage(canvas, num.x, num.y, num.W, num.H)
  ctx.globalAlpha = 1
}
