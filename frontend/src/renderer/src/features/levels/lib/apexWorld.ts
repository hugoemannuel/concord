import type { ApexBakery } from './apexBake'
import { drawPiece, makePiece, type Piece } from './apexPaint'
import type { Tex } from './genesisNoise'

/**
 * Um mundo da travessia (cada marco de 10 a 90): o fundo pintado uma vez e o
 * movimento característico desenhado por cima, no mesmo sistema (centro em
 * 0,0, unidades da tela). A cena usa o mesmo mundo no portal, no anel da
 * convergência e na esfera do trono.
 */

/** A caixa do mundo: um pouco maior que a tela, para girar e aproximar sem ver a borda. */
export interface WorldBox {
  w: number
  h: number
  /** Lado menor. */
  m: number
}

export interface World {
  bg: Piece
  /** Movimento por cima do fundo (no transform do mundo). `t` em ms. */
  live: (ctx: CanvasRenderingContext2D, t: number) => void
}

/** O que cada mundo recebe para se montar. */
export interface WorldKit {
  box: WorldBox
  bakery: ApexBakery
  /** Quando o mundo tem que estar pintado (ms). */
  by: number
  tile: Tex | null
  seed: number
  r: () => number
}

/** Lado máximo do fundo de cada mundo (px): ~1,1 MB por mundo em qualquer tela. */
export const WORLD_PX = 700
const OVERSCAN = 1.14

export function worldBox(w: number, h: number): WorldBox {
  const bw = w * OVERSCAN
  const bh = h * OVERSCAN
  return { w: bw, h: bh, m: Math.min(bw, bh) }
}

export const worldPiece = (box: WorldBox): Piece => makePiece(box.w, box.h, WORLD_PX)

/** Desenha o mundo centrado em (x, y), na escala `k` e girado `roll`. */
export function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  t: number,
  x: number,
  y: number,
  k: number,
  roll: number
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(roll)
  ctx.scale(k, k)
  drawPiece(ctx, world.bg)
  world.live(ctx, t)
  ctx.restore()
}
