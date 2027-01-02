// Arrastar, aumentar e girar uma peça (texto, figurinha). Os dedos vêm em pixels da tela.
import type { Box, Point, Size } from './cropBox'
import { normalAngle, type PlacedLayer } from './layers'
import { viewScale, type Viewport } from './viewport'

const MIN_SIZE = 0.015
const MAX_SIZE = 1.5

const between = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

/** Perto de um ângulo reto a peça encaixa nele (4°). */
const SNAP = (4 * Math.PI) / 180

function snapped(angle: number): number {
  const right = Math.PI / 2
  const nearest = Math.round(angle / right) * right
  return normalAngle(Math.abs(angle - nearest) < SNAP ? nearest : angle)
}

export function resizeItem<T extends PlacedLayer>(item: T, factor: number): T {
  return { ...item, size: between(item.size * factor, MIN_SIZE, MAX_SIZE) }
}

export const turnItem = <T extends PlacedLayer>(item: T, by: number): T => ({ ...item, angle: normalAngle(item.angle + by) })

/** Anda (de 0 a 1 da imagem) sem o centro sair do pedaço à vista: a peça nunca se perde. */
export function moveItem<T extends PlacedLayer>(item: T, by: Point, bounds: Box): T {
  return {
    ...item,
    x: between(item.x + by.x, bounds.x, bounds.x + bounds.w),
    y: between(item.y + by.y, bounds.y, bounds.y + bounds.h)
  }
}

/** Quanto um movimento na tela anda dentro da imagem. */
export function screenDelta(viewport: Viewport, from: Point, to: Point): Point {
  const scale = viewScale(viewport)
  const { width, height } = viewport.image
  return { x: (to.x - from.x) / scale / width, y: (to.y - from.y) / scale / height }
}

const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y)
const angleOf = (a: Point, b: Point): number => Math.atan2(b.y - a.y, b.x - a.x)
const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** Estica e gira pela reta entre dois pontos: os dois dedos ou o centro da peça e a alça. */
function stretch<T extends PlacedLayer>(item: T, from: [Point, Point], to: [Point, Point]): T {
  const factor = distance(...to) / Math.max(1, distance(...from))
  const angle = snapped(item.angle + angleOf(...to) - angleOf(...from))
  return { ...resizeItem(item, factor), angle }
}

/** Um dedo ou o mouse: onde encostou e onde está. */
export interface Finger {
  id: number | string
  from: Point
  to: Point
}

export interface ItemGesture<T extends PlacedLayer = PlacedLayer> {
  /** A peça como estava quando os dedos atuais encostaram. */
  base: T
  fingers: Finger[]
  /** Puxando a alça: o centro da peça na tela, em volta do qual ela gira. */
  pivot: Point | null
}

/** A peça depois do gesto: um dedo arrasta (ou puxa a alça); dois arrastam, aumentam e giram. */
export function gestureItem<T extends PlacedLayer>(
  { base, fingers, pivot }: ItemGesture<T>,
  viewport: Viewport,
  bounds: Box
): T {
  const [a, b] = fingers
  if (!a) return base
  if (b) {
    const moved = moveItem(base, screenDelta(viewport, middle(a.from, b.from), middle(a.to, b.to)), bounds)
    return stretch(moved, [a.from, b.from], [a.to, b.to])
  }
  if (pivot) return stretch(base, [pivot, a.from], [pivot, a.to])
  return moveItem(base, screenDelta(viewport, a.from, a.to), bounds)
}

/** Pôs ou tirou um dedo: a conta recomeça de onde a peça está, sem pular. */
export function regrip<T extends PlacedLayer>(gesture: ItemGesture<T>, now: T, fingers: Finger[]): ItemGesture<T> {
  return { ...gesture, base: now, fingers: fingers.map((f) => ({ ...f, from: f.to })) }
}

/** Mexer menos do que isso (em pixels) ainda é um toque. */
const TAP_SLOP = 5

export const isTap = (fingers: Finger[]): boolean =>
  fingers.length === 1 && fingers.every((f) => distance(f.from, f.to) < TAP_SLOP)

/** Centro e tamanho da peça no palco, em pixels da tela. */
export function itemOnStage(item: PlacedLayer, box: Size, viewport: Viewport): Point & Size {
  const { image, view } = viewport
  const scale = viewScale(viewport)
  return {
    x: (item.x * image.width - view.x) * scale,
    y: (item.y * image.height - view.y) * scale,
    width: box.width * scale,
    height: box.height * scale
  }
}

/** A peça mais de cima embaixo do ponto; `reach` alarga as pequenas para o dedo. */
export function itemAt<T extends PlacedLayer>(
  items: { item: T; place: Point & Size }[],
  at: Point,
  reach: number
): T | null {
  const hit = items.findLast(({ item, place }) => {
    const [dx, dy] = [at.x - place.x, at.y - place.y]
    const [cos, sin] = [Math.cos(-item.angle), Math.sin(-item.angle)]
    const inside = (v: number, side: number): boolean => Math.abs(v) <= Math.max(side, reach) / 2
    return inside(dx * cos - dy * sin, place.width) && inside(dx * sin + dy * cos, place.height)
  })
  return hit?.item ?? null
}
