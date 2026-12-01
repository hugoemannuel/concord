import { clamp01, hexA } from './sceneKit'

/**
 * Brilho grande e liso para a cena do marco 60. O `glow` do sceneKit é uma
 * imagem de 64 px: esticada para meia tela vira anéis de degrau ("alvo").
 * Aqui o brilho é um degradê radial de verdade (o navegador desenha em
 * precisão cheia, com dithering), criado uma vez por cor na montagem
 * (`primeGlows`) e só posicionado por quadro (translate/scale).
 */

const BASE = 128
const cache = new Map<string, CanvasGradient>()

function make(ctx: CanvasRenderingContext2D, color: string): CanvasGradient {
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, BASE)
  for (let i = 0; i <= 10; i++) {
    const x = i / 10
    grad.addColorStop(x, hexA(color, (1 - x) ** 2.4))
  }
  cache.set(color, grad)
  return grad
}

/** Cria (na montagem) os degradês das cores que a cena vai usar. */
export function primeGlows(ctx: CanvasRenderingContext2D, colors: readonly string[]): void {
  for (const c of colors) if (!cache.has(c)) make(ctx, c)
}

/**
 * Ruído de ±2 nos canais (`from` 3: só o alfa; 0: cor e alfa): quebra os
 * degraus de 8 bits dos degradês pré-desenhados. Só na montagem.
 */
export function dither(g: CanvasRenderingContext2D, w: number, h: number, from = 3): void {
  const img = g.getImageData?.(0, 0, w, h) as ImageData | undefined
  if (!img?.data?.length) return
  const d = img.data
  let seed = 12345
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue
    for (let c = from; c < 4; c++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      d[i + c] = Math.max(0, Math.min(255, d[i + c] + ((seed >> 16) % 5) - 2))
    }
  }
  g.putImageData(img, 0, 0)
}

/** Brilho grande no ponto (x, y), raio `r`; achatado no y por `squash`. */
export function drawSoft(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  r: number,
  alpha: number,
  squash = 1
): void {
  if (alpha <= 0.002 || r <= 0.5) return
  const grad = cache.get(color) ?? make(ctx, color)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / BASE, (r / BASE) * squash)
  ctx.globalAlpha = clamp01(alpha)
  ctx.fillStyle = grad
  ctx.fillRect(-BASE, -BASE, BASE * 2, BASE * 2)
  ctx.restore()
}
