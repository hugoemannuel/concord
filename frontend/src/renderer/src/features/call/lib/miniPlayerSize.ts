import { clampTo, type Point } from './liveSize'
import { clampMiniPlayer, type MiniPlayerOffset, type MiniPlayerViewport } from './miniPlayerPosition'

// Tamanho da miniatura da transmissão (ScreenMiniPlayer): só a largura é
// escolhida, a altura segue em 16:9. Puro, sem React.

export const MINI_DEFAULT_WIDTH = 288
export const MINI_MIN_WIDTH = 208
/** Passo das setas do teclado. */
export const MINI_STEP = 32
const RATIO = 16 / 9
/** Quanto da janela ela pode tomar. */
const MAX_SHARE = 0.8
/** Janela mais estreita que isso (celular): o tamanho de sempre, sem alça. */
export const MINI_RESIZE_MIN_VIEWPORT = 768

export interface MiniSize {
  width: number
  height: number
}

/** Em que canto está a alça: o virado para o meio da janela, onde há espaço. */
export interface MiniGrip {
  left: boolean
  top: boolean
}

export interface MiniBox {
  width: number
  offset: MiniPlayerOffset
}

export const miniSize = (width: number): MiniSize => ({ width, height: width / RATIO })

export function miniWidthRange(viewport: MiniPlayerViewport): { min: number; max: number } {
  const byHeight = (viewport.height - viewport.top) * RATIO
  const max = Math.floor(MAX_SHARE * Math.min(viewport.width, byHeight))
  return { min: MINI_MIN_WIDTH, max: Math.max(MINI_MIN_WIDTH, max) }
}

const fitWidth = (width: number, viewport: MiniPlayerViewport): number => {
  const { min, max } = miniWidthRange(viewport)
  return Math.round(clampTo(width, min, max))
}

/** Largura de verdade: a escolhida, do tamanho que cabe agora. */
export function miniWidth(preferred: number | null, viewport: MiniPlayerViewport): number {
  if (viewport.width < MINI_RESIZE_MIN_VIEWPORT) return MINI_DEFAULT_WIDTH
  return fitWidth(preferred ?? MINI_DEFAULT_WIDTH, viewport)
}

export function miniGrip(
  offset: MiniPlayerOffset,
  size: MiniSize,
  viewport: MiniPlayerViewport
): MiniGrip {
  return {
    left: offset.right + size.width / 2 <= viewport.width / 2,
    top: offset.bottom + size.height / 2 <= (viewport.height - viewport.top) / 2
  }
}

/** A caixa com outra largura, crescendo para o lado da alça (o canto oposto não sai do lugar). */
export function growMini(
  start: MiniBox,
  grip: MiniGrip,
  width: number,
  viewport: MiniPlayerViewport
): MiniBox {
  const size = miniSize(fitWidth(width, viewport))
  const grown = size.width - start.width
  const offset = {
    right: start.offset.right - (grip.left ? 0 : grown),
    bottom: start.offset.bottom - (grip.top ? 0 : grown / RATIO)
  }
  return { width: size.width, offset: clampMiniPlayer(offset, size, viewport) }
}

/** Arrasto da alça: conta o quanto o ponteiro andou na diagonal da miniatura. */
export function resizeMini(
  start: MiniBox,
  grip: MiniGrip,
  delta: Point,
  viewport: MiniPlayerViewport
): MiniBox {
  const dx = grip.left ? -delta.x : delta.x
  const dy = grip.top ? -delta.y : delta.y
  const grown = (dx * RATIO + dy) * (RATIO / (RATIO * RATIO + 1))
  return growMini(start, grip, start.width + grown, viewport)
}
