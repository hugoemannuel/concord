// Arrastar a imagem em tela cheia sem zoom: para o lado troca de imagem, para cima ou para baixo fecha.
import type { Point, ZoomView } from './imageZoom'

export type DragEnd = 'prev' | 'next' | 'close' | 'stay'

/** Para que lado troca: 1 = a próxima. */
export const swipeStep = (end: 'prev' | 'next'): 1 | -1 => {
  'worklet'
  return end === 'next' ? 1 : -1
}

export interface Neighbors {
  prev: boolean
  next: boolean
}

export interface DragRelease extends Point {
  velocityX: number
  velocityY: number
}

/** Quanto da tela o dedo precisa andar; um movimento rápido vale com menos. */
const DISTANCE = 0.25
const FLICK = 800
/** Sem imagem daquele lado, ela acompanha só um pouco o dedo. */
const RESISTANCE = 0.25

const isSideways = (d: Point): boolean => {
  'worklet'
  return Math.abs(d.x) > Math.abs(d.y)
}

/** Onde a imagem fica com o dedo na tela: num eixo só, o do movimento. */
export function dragAtRest(d: Point, has: Neighbors): ZoomView {
  'worklet'
  if (!isSideways(d)) return { scale: 1, x: 0, y: d.y }
  const free = d.x > 0 ? has.prev : has.next
  return { scale: 1, x: free ? d.x : d.x * RESISTANCE, y: 0 }
}

/** Passou da distância, ou foi um movimento rápido para o mesmo lado. */
const goesOut = (moved: number, velocity: number, size: number): boolean => {
  'worklet'
  return Math.abs(moved) > size * DISTANCE || (Math.abs(velocity) > FLICK && velocity * moved > 0)
}

export function dragEnd(r: DragRelease, view: { width: number; height: number }, has: Neighbors): DragEnd {
  'worklet'
  if (!isSideways(r)) return goesOut(r.y, r.velocityY, view.height) ? 'close' : 'stay'
  if (!goesOut(r.x, r.velocityX, view.width)) return 'stay'
  if (r.x > 0) return has.prev ? 'prev' : 'stay'
  return has.next ? 'next' : 'stay'
}
