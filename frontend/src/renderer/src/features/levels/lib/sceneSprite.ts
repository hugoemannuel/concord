/**
 * Peças das cenas pré-desenhadas em canvas escondidos. Por quadro a cena só
 * copia as imagens com drawImage; sem contexto 2D, a peça é desenhada direto
 * (mais caro, mas não quebra).
 */

type Paint = (g: CanvasRenderingContext2D) => void

export interface Sprite {
  canvas: HTMLCanvasElement | null
  /** Retângulo que a peça ocupa nas coordenadas de desenho dela. */
  x: number
  y: number
  w: number
  h: number
  paint: Paint
}

export function makeSprite(
  x: number,
  y: number,
  w: number,
  h: number,
  res: number,
  paint: Paint
): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(w * res))
  canvas.height = Math.max(1, Math.ceil(h * res))
  const g = canvas.getContext('2d')
  if (!g) return { canvas: null, x, y, w, h, paint }
  g.setTransform(res, 0, 0, res, -x * res, -y * res)
  paint(g)
  return { canvas, x, y, w, h, paint }
}

/** Carimba a peça em (x, y), girada e na escala pedida; `squash` achata o eixo y. */
export function stamp(
  ctx: CanvasRenderingContext2D,
  sp: Sprite,
  x: number,
  y: number,
  rot: number,
  scale: number,
  alpha: number,
  squash = 1
): void {
  if (alpha <= 0.002 || scale <= 0.001) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale * squash)
  ctx.globalAlpha = alpha
  if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
  else sp.paint(ctx)
  ctx.restore()
}

/** Desenha a peça no lugar dela, no transform atual (para montar peças articuladas). */
export function blit(ctx: CanvasRenderingContext2D, sp: Sprite): void {
  if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
  else sp.paint(ctx)
}
