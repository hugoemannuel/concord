// Cópia adaptada do desktop (frontend/.../features/imageEditor/lib): mudou uma conta, mude nas duas.
// Contas da caixa de recorte do editor de foto. Tudo de 0 a 1 dentro da imagem como ela aparece
// (já girada e espelhada): o mesmo recorte vale para a prévia e para o arquivo final.

export interface Size {
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface Box extends Point {
  w: number
  h: number
}

/** Lado que a alça puxa: -1 esquerda/cima, 1 direita/baixo, 0 não mexe nesse eixo. */
export interface Handle {
  hx: -1 | 0 | 1
  hy: -1 | 0 | 1
}

export const FULL_BOX: Box = { x: 0, y: 0, w: 1, h: 1 }
/** O menor recorte: 5% de cada lado (abaixo disso as alças se cobrem). */
export const MIN_SIDE = 0.05

const between = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

/** Proporção em pixels (16/9) → proporção da caixa, que é relativa ao tamanho da imagem. */
export const boxRatio = (ratio: number, image: Size): number => (ratio * image.height) / image.width

/** A maior caixa com a proporção pedida, no mesmo centro da atual (sem sair da imagem). */
export function fitRatio(box: Box, ratio: number, image: Size): Box {
  const k = boxRatio(ratio, image)
  const w = Math.min(1, k)
  const h = Math.min(1, 1 / k)
  return {
    x: between(box.x + (box.w - w) / 2, 0, 1 - w),
    y: between(box.y + (box.h - h) / 2, 0, 1 - h),
    w,
    h
  }
}

export function moveBox(box: Box, dx: number, dy: number): Box {
  return { ...box, x: between(box.x + dx, 0, 1 - box.w), y: between(box.y + dy, 0, 1 - box.h) }
}

/** Um eixo do redimensionar: o lado oposto ao da alça fica parado. */
function resizeAxis(start: number, size: number, side: -1 | 0 | 1, delta: number): [number, number] {
  if (side === 0) return [start, size]
  const min = Math.min(MIN_SIDE, size)
  if (side === 1) return [start, between(size + delta, min, 1 - start)]
  const end = start + size
  const next = between(size - delta, min, end)
  return [end - next, next]
}

function resizeFree(box: Box, { hx, hy }: Handle, dx: number, dy: number): Box {
  const [x, w] = resizeAxis(box.x, box.w, hx, dx)
  const [y, h] = resizeAxis(box.y, box.h, hy, dy)
  return { x, y, w, h }
}

/** Com a proporção travada só os cantos puxam: vale o eixo que mais cresceu, dentro do espaço que há. */
function resizeLocked(box: Box, { hx, hy }: Handle, dx: number, dy: number, k: number): Box {
  const right = box.x + box.w
  const bottom = box.y + box.h
  const roomW = hx > 0 ? 1 - box.x : right
  const roomH = hy > 0 ? 1 - box.y : bottom
  const max = Math.min(roomW, roomH * k)
  const min = Math.min(max, Math.max(MIN_SIDE, MIN_SIDE * k))
  const w = between(Math.max(box.w + hx * dx, (box.h + hy * dy) * k), min, max)
  const h = w / k
  return { x: hx > 0 ? box.x : right - w, y: hy > 0 ? box.y : bottom - h, w, h }
}

/** Puxa uma alça. `ratio` (em pixels) trava a proporção; null deixa livre. */
export function resizeBox(
  box: Box,
  handle: Handle,
  delta: Point,
  ratio: number | null,
  image: Size
): Box {
  if (ratio === null) return resizeFree(box, handle, delta.x, delta.y)
  return resizeLocked(box, handle, delta.x, delta.y, boxRatio(ratio, image))
}

/** O recorte em pixels inteiros da imagem, sempre com pelo menos 1×1. */
export function pixelBox(box: Box, image: Size): Box {
  const x = between(Math.round(box.x * image.width), 0, image.width - 1)
  const y = between(Math.round(box.y * image.height), 0, image.height - 1)
  return {
    x,
    y,
    w: between(Math.round(box.w * image.width), 1, image.width - x),
    h: between(Math.round(box.h * image.height), 1, image.height - y)
  }
}

/** O tamanho em que a imagem cabe inteira no espaço (imagem pequena cresce, para dar para mexer). */
export function containSize(image: Size, room: Size): Size {
  const scale = Math.min(room.width / image.width, room.height / image.height)
  return {
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale))
  }
}
