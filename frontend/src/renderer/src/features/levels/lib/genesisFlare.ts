import { drawGlow } from './sceneKit'

/**
 * Cruz de difração (marco 90): dois brilhos achatados que se cruzam, com a
 * ponta sumindo suave, em vez de uma estrela chapada de quatro pontas. Para
 * os brilhos grandes (supernovas, anel de diamante, cabeça do cometa).
 */
export function flare(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  len: number,
  alpha: number,
  rot: number
): void {
  if (alpha <= 0.002 || len <= 1) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.save()
  ctx.scale(1, 0.04)
  drawGlow(ctx, color, 0, 0, len, alpha)
  ctx.restore()
  ctx.scale(0.04, 1)
  drawGlow(ctx, color, 0, 0, len * 0.75, alpha)
  ctx.restore()
}
