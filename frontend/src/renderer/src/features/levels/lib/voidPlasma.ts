import { hash } from './voidTube'

/**
 * Plasma do marco 80 (jatos e feixe do quasar): fios que se enroscam em
 * hélice em volta do eixo, abrindo para fora, e relâmpagos que saem do feixe
 * em zigue-zague, trocando a cada fatia de tempo. Eixo local: (0, 0) → (0, -len).
 */

const POINTS = 90
const BOLT_STEPS = 7

export interface Helix {
  len: number
  /** Largura da hélice na ponta (na base é um quarto). */
  width: number
  /** Voltas ao longo do comprimento e fase (gira com o tempo). */
  turns: number
  phase: number
  lineWidth: number
}

/** Fios em hélice (3 por padrão), cada um com brilho largo e miolo. */
export function drawHelix(
  ctx: CanvasRenderingContext2D,
  h: Helix,
  colors: readonly string[],
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let s = 0; s < colors.length; s++) {
    const off = (s / colors.length) * Math.PI * 2
    // Cada fio com o seu passo e a amplitude variando: plasma, não fita de DNA.
    const turns = h.turns * (1 + 0.27 * s)
    for (const pass of [0, 1]) {
      ctx.globalAlpha = alpha * (pass ? 0.6 : 0.12)
      ctx.strokeStyle = pass ? colors[s] : colors[(s + 1) % colors.length]
      ctx.lineWidth = h.lineWidth * (pass ? 1 : 5)
      ctx.beginPath()
      for (let k = 0; k <= POINTS; k++) {
        const u = k / POINTS
        const wob = 0.65 + 0.35 * Math.sin(u * 11 + h.phase * 1.3 + s * 2)
        const amp = h.width * (0.25 + 0.75 * Math.sqrt(u)) * wob
        const x = amp * Math.sin(u * turns * Math.PI * 2 - h.phase * (1 + 0.2 * s) + off)
        if (k === 0) ctx.moveTo(x, -u * h.len)
        else ctx.lineTo(x, -u * h.len)
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/** Um relâmpago: sai do eixo na altura `y0` para o lado `side`, em zigue-zague. */
function bolt(
  ctx: CanvasRenderingContext2D,
  seed: number,
  y0: number,
  side: number,
  reach: number
): void {
  let x = 0
  let y = y0
  ctx.beginPath()
  ctx.moveTo(x, y)
  for (let i = 1; i <= BOLT_STEPS; i++) {
    x += side * (reach / BOLT_STEPS) * (0.5 + hash(seed + i) * 1.1)
    y += (hash(seed + i * 3.7) - 0.5) * reach * 0.35
    ctx.lineTo(x, y)
    // Um galho curto no meio.
    if (i === 3) {
      ctx.lineTo(x + side * reach * 0.12, y + (hash(seed + 9) - 0.5) * reach * 0.4)
      ctx.moveTo(x, y)
    }
  }
  ctx.stroke()
}

/** Relâmpagos saindo do feixe; mudam a cada 55 ms (determinístico pelo tempo). */
export function drawBolts(
  ctx: CanvasRenderingContext2D,
  len: number,
  reach: number,
  count: number,
  t: number,
  alpha: number
): void {
  if (alpha <= 0.002) return
  const slot = Math.floor(t / 55)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let k = 0; k < count; k++) {
    const seed = slot * 31.7 + k * 7.3
    if (hash(seed + 5) < 0.3) continue
    const y0 = -(hash(seed) * 2 - 1) * len * 0.8
    const side = hash(seed + 2) < 0.5 ? -1 : 1
    const size = reach * (0.4 + hash(seed + 4) * 0.6)
    for (const pass of [0, 1]) {
      ctx.globalAlpha = alpha * (pass ? 0.95 : 0.25)
      ctx.strokeStyle = pass ? '#ffffff' : '#a5b4fc'
      ctx.lineWidth = pass ? 1.6 : 6
      bolt(ctx, seed, y0, side, size)
    }
  }
  ctx.globalAlpha = 1
}
