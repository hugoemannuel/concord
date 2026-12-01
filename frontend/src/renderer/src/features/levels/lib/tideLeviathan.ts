import { clamp01, glow as glowSprite } from './sceneKit'
import { blit, makeSprite, type Sprite } from './sceneSprite'

/**
 * O leviatã do marco 40: uma criatura enorme em silhueta (comprimento 1,
 * cabeça em -0,5, nadando para a esquerda), com espinhos no dorso, mandíbula
 * projetada, cauda e nadadeira que se mexem, faixas bioluminescentes que
 * pulsam ao longo do corpo e um olho grande que acende. Corpo, cauda e
 * nadadeira são pré-desenhados; por quadro só se giram as peças e se
 * desenham as faixas (traço tracejado correndo) e o olho.
 */

const BIO = '#5eead4'
const BIO_LIGHT = '#a5f3fc'
const EYE = '#e6fdff'
/** Olho (unidades do corpo); usado também para alinhar o olho com o número. */
export const EYE_U = -0.39
export const EYE_V = -0.028
const TAIL_U = 0.43
const FIN_U = -0.2
const FIN_V = 0.075
/** Fotóforos em cada fileira. */
const DOTS = 26

function skin(g: CanvasRenderingContext2D): CanvasGradient {
  const grad = g.createLinearGradient(0, -0.11, 0, 0.1)
  grad.addColorStop(0, '#1a4a9a')
  grad.addColorStop(0.18, '#0a2459')
  grad.addColorStop(0.6, '#03102e')
  grad.addColorStop(1, '#01071a')
  return grad
}

function paintBody(g: CanvasRenderingContext2D): void {
  g.fillStyle = skin(g)
  g.beginPath()
  g.moveTo(-0.5, 0.012)
  g.bezierCurveTo(-0.5, -0.03, -0.47, -0.06, -0.42, -0.07)
  g.quadraticCurveTo(-0.37, -0.1, -0.3, -0.093)
  g.bezierCurveTo(-0.1, -0.1, 0.18, -0.07, TAIL_U, -0.02)
  g.lineTo(TAIL_U, 0.02)
  g.bezierCurveTo(0.2, 0.07, -0.05, 0.1, -0.25, 0.088)
  g.quadraticCurveTo(-0.42, 0.075, -0.48, 0.045)
  g.lineTo(-0.515, 0.04)
  g.closePath()
  g.fill()
  // Espinhos no dorso, maiores no meio.
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const u = -0.3 + i * 0.065
    const back = -0.095 + 0.075 * ((u + 0.3) / 0.73) ** 2
    const tall = 0.045 * (1 - Math.abs(u - 0.02) / 0.42)
    g.moveTo(u - 0.022, back + 0.008)
    g.lineTo(u + 0.012, back - tall)
    g.lineTo(u + 0.02, back + 0.01)
  }
  g.fill()
  // Boca: um risco claro e fino da ponta até o canto.
  g.strokeStyle = 'rgba(94,234,212,.35)'
  g.lineWidth = 0.003
  g.beginPath()
  g.moveTo(-0.505, 0.03)
  g.quadraticCurveTo(-0.44, 0.04, -0.36, 0.022)
  g.stroke()
}

function paintTail(g: CanvasRenderingContext2D): void {
  g.fillStyle = skin(g)
  g.beginPath()
  g.moveTo(-0.01, -0.02)
  g.quadraticCurveTo(0.06, -0.04, 0.13, -0.13)
  g.quadraticCurveTo(0.11, -0.04, 0.095, 0)
  g.quadraticCurveTo(0.11, 0.04, 0.13, 0.13)
  g.quadraticCurveTo(0.06, 0.04, -0.01, 0.02)
  g.closePath()
  g.fill()
}

function paintFin(g: CanvasRenderingContext2D): void {
  g.fillStyle = skin(g)
  g.beginPath()
  g.moveTo(-0.04, 0)
  g.quadraticCurveTo(0.02, 0.08, 0.1, 0.15)
  g.quadraticCurveTo(0.03, 0.13, -0.0, 0.03)
  g.quadraticCurveTo(0.0, 0.0, 0.04, 0)
  g.closePath()
  g.fill()
}

export interface Leviathan {
  body: Sprite
  tail: Sprite
  fin: Sprite
}

export function makeLeviathan(): Leviathan {
  return {
    body: makeSprite(-0.53, -0.16, 1.0, 0.27, 900, paintBody),
    tail: makeSprite(-0.02, -0.14, 0.16, 0.28, 900, paintTail),
    fin: makeSprite(-0.05, -0.01, 0.17, 0.18, 900, paintFin)
  }
}

/** Brilho em coordenadas do corpo (o drawGlow ignora raios menores que meio pixel). */
function glowAt(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  r: number,
  a: number
): void {
  if (a <= 0.002) return
  ctx.globalAlpha = clamp01(a)
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2)
}

/** Um ponto da curva de Bézier (só na montagem). */
function bez(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const v = 1 - u
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3
}

/** Fotóforos em duas fileiras pelo flanco: [u, v, posição 0–1 ao longo da fileira]… */
const PHOTOPHORES = ((): Float32Array => {
  const rows = [
    [-0.4, 0.035, -0.2, 0.06, 0.15, 0.045, 0.41, 0.004],
    [-0.33, -0.045, -0.1, -0.06, 0.15, -0.04, 0.38, -0.012]
  ]
  const out = new Float32Array(rows.length * DOTS * 3)
  rows.forEach((c, r) => {
    for (let i = 0; i < DOTS; i++) {
      const u = i / (DOTS - 1)
      const k = (r * DOTS + i) * 3
      out[k] = bez(c[0], c[2], c[4], c[6], u)
      out[k + 1] = bez(c[1], c[3], c[5], c[7], u)
      out[k + 2] = u
    }
  })
  return out
})()

/** Faixas de fotóforos: acesos de leve e com pulsos de luz correndo da cabeça à cauda. */
function drawBands(ctx: CanvasRenderingContext2D, t: number, a: number): void {
  ctx.globalCompositeOperation = 'lighter'
  const head = (t * 0.0007) % 1.4
  for (let i = 0; i < PHOTOPHORES.length; i += 3) {
    const d = PHOTOPHORES[i + 2] - head + 0.2
    const pulse = Math.max(0, 1 - Math.abs(d) * 7)
    glowAt(
      ctx,
      pulse > 0.3 ? BIO_LIGHT : BIO,
      PHOTOPHORES[i],
      PHOTOPHORES[i + 1],
      0.009 + 0.012 * pulse,
      a * (0.35 + 0.65 * pulse)
    )
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Olho amendoado verde-água com pupila em fenda; `glow` acende tudo. */
function drawEye(ctx: CanvasRenderingContext2D, glow: number, alpha: number): void {
  ctx.globalCompositeOperation = 'lighter'
  glowAt(ctx, BIO, EYE_U, EYE_V, 0.09, glow * alpha * 0.9)
  glowAt(ctx, EYE, EYE_U, EYE_V, 0.035, glow * alpha)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = alpha * (0.3 + 0.7 * glow)
  ctx.fillStyle = '#2dd4bf'
  ctx.beginPath()
  ctx.ellipse(EYE_U, EYE_V, 0.026, 0.012, -0.12, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#01121f'
  ctx.beginPath()
  ctx.ellipse(EYE_U, EYE_V, 0.004, 0.0115, -0.12, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = EYE
  ctx.beginPath()
  ctx.arc(EYE_U - 0.009, EYE_V - 0.004, 0.0028, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * Desenha o leviatã com o centro do corpo em (x, y), `len` px de
 * comprimento. `glow` acende faixas e olho; `t` move cauda e nadadeira.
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
  const beat = Math.sin(t * 0.0042)
  ctx.save()
  ctx.translate(x, y + Math.sin(t * 0.0016) * len * 0.01)
  ctx.rotate(Math.cos(t * 0.0016) * 0.025)
  ctx.scale(len, len)
  ctx.globalAlpha = alpha
  ctx.save()
  ctx.translate(FIN_U, FIN_V)
  ctx.rotate(0.18 * Math.sin(t * 0.003))
  blit(ctx, lev.fin)
  ctx.restore()
  ctx.save()
  ctx.translate(TAIL_U, 0)
  ctx.rotate(0.28 * beat)
  blit(ctx, lev.tail)
  ctx.restore()
  blit(ctx, lev.body)
  if (glow > 0.01) {
    drawBands(ctx, t, alpha * glow * (0.6 + 0.4 * Math.sin(t * 0.005)))
    drawEye(ctx, glow, alpha)
  }
  ctx.restore()
  ctx.globalAlpha = 1
}
