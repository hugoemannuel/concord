// Contas do "Editar imagem" (recorte do avatar, do banner e da faixa antes de enviar), iguais às do desktop.
// A imagem cobre o quadro com zoom 1; o arrasto (offset, em px do quadro) nunca deixa aparecer área vazia.

export interface Size {
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

/** O pedaço da imagem original, em px dela. */
export interface SourceRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

export interface CropView {
  zoom: number
  offset: Point
}

export type CropKind = 'avatar' | 'banner' | 'nameplate' | 'event' | 'roleIcon'

export const MIN_ZOOM = 1
export const MAX_ZOOM = 3
export const WHOLE_VIEW: CropView = { zoom: MIN_ZOOM, offset: { x: 0, y: 0 } }

/** Saídas do desktop: avatar 512×512, banner 680×240 (17:6) e faixa atrás do nome 600×100 (6:1) e ícone de cargo 64×64. O banner de evento é 16:9. */
export const CROP_OUTPUT: Record<CropKind, Size> = {
  avatar: { width: 512, height: 512 },
  banner: { width: 680, height: 240 },
  nameplate: { width: 600, height: 100 },
  event: { width: 1280, height: 720 },
  roleIcon: { width: 64, height: 64 }
}

/** O avatar não passa disto: sobra tela para a régua e os botões. */
const MAX_FRAME_HEIGHT = 300

/** O quadro do recorte na tela, na proporção da saída, dentro da largura que há. */
export function cropFrame(kind: CropKind, available: number): Size {
  const { width, height } = CROP_OUTPUT[kind]
  const shown = Math.min(Math.max(1, available), (MAX_FRAME_HEIGHT * width) / height)
  return { width: Math.round(shown), height: Math.round((shown * height) / width) }
}

/** Menor escala que faz a imagem cobrir o quadro inteiro. */
export function coverScale(image: Size, frame: Size): number {
  return Math.max(frame.width / image.width, frame.height / image.height)
}

export const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

/** Arrasto permitido para o zoom atual (a imagem sempre cobre o quadro). */
export function clampOffset(image: Size, frame: Size, zoom: number, offset: Point): Point {
  const scale = coverScale(image, frame) * clampZoom(zoom)
  const maxX = Math.max(0, (image.width * scale - frame.width) / 2)
  const maxY = Math.max(0, (image.height * scale - frame.height) / 2)
  const clamp = (v: number, max: number): number => Math.min(max, Math.max(-max, v)) || 0
  return { x: clamp(offset.x, maxX), y: clamp(offset.y, maxY) }
}

/** Tamanho e posição da imagem dentro do quadro (centralizada, mais o arrasto). */
export function imagePlacement(natural: Size, frame: Size, view: CropView): { width: number; height: number; left: number; top: number } {
  const scale = coverScale(natural, frame) * view.zoom
  const shown = clampOffset(natural, frame, view.zoom, view.offset)
  const width = natural.width * scale
  const height = natural.height * scale
  return { width, height, left: (frame.width - width) / 2 + shown.x, top: (frame.height - height) / 2 + shown.y }
}

/** Pedaço da imagem original que aparece no quadro. */
export function sourceRect(image: Size, frame: Size, view: CropView): SourceRect {
  const scale = coverScale(image, frame) * clampZoom(view.zoom)
  const { x, y } = clampOffset(image, frame, view.zoom, view.offset)
  return {
    sx: (image.width * scale - frame.width) / 2 / scale - x / scale,
    sy: (image.height * scale - frame.height) / 2 / scale - y / scale,
    sw: frame.width / scale,
    sh: frame.height / scale
  }
}

/** O recorte pega a imagem inteira (zoom mínimo e mesma proporção do quadro)? */
export function coversWhole(rect: SourceRect, image: Size): boolean {
  return rect.sx <= 0.5 && rect.sy <= 0.5 && rect.sw >= image.width - 1 && rect.sh >= image.height - 1
}

/**
 * Pixels que um GIF recortado pode somar em todos os quadros: o celular reescreve um a um, e acima disto a
 * espera passa de alguns segundos. GIF longo sai menor (nunca com menos quadros).
 */
export const MAX_GIF_PIXELS = 12_000_000

/** Tamanho do GIF recortado: a saída, sem ampliar o original e sem passar do que o aparelho reescreve bem. */
export function gifOutput(rect: Pick<SourceRect, 'sw' | 'sh'>, out: Size, frames: number): Size {
  const fits = Math.min(1, out.width / rect.sw, out.height / rect.sh)
  const pixels = rect.sw * fits * rect.sh * fits * Math.max(1, frames)
  const scale = fits * Math.min(1, Math.sqrt(MAX_GIF_PIXELS / pixels))
  return { width: Math.max(1, Math.round(rect.sw * scale)), height: Math.max(1, Math.round(rect.sh * scale)) }
}

/** Onde os dedos estão: o meio deles e a distância entre os dois primeiros (0 com um só). */
export interface Touches {
  count: number
  center: Point
  spread: number
}

export function readTouches(points: readonly { pageX: number; pageY: number }[]): Touches {
  const [a, b] = points
  if (!a) return { count: 0, center: { x: 0, y: 0 }, spread: 0 }
  if (!b) return { count: 1, center: { x: a.pageX, y: a.pageY }, spread: 0 }
  return {
    count: 2,
    center: { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 },
    spread: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)
  }
}

export interface Grip {
  touches: Touches
  view: CropView
}

/** A vista depois de os dedos irem de `grip` até `now`: um arrasta, dois arrastam e ampliam. */
export function gestureView(natural: Size, frame: Size, grip: Grip, now: Touches): CropView {
  const { touches, view } = grip
  const zoom = touches.spread > 0 && now.spread > 0 ? clampZoom((view.zoom * now.spread) / touches.spread) : view.zoom
  const grown = zoom / view.zoom
  const moved = { x: view.offset.x * grown + now.center.x - touches.center.x, y: view.offset.y * grown + now.center.y - touches.center.y }
  return { zoom, offset: clampOffset(natural, frame, zoom, moved) }
}

/** Zoom pela régua: o meio do quadro continua no mesmo ponto da imagem. */
export function zoomTo(natural: Size, frame: Size, view: CropView, zoom: number): CropView {
  const next = clampZoom(zoom)
  const grown = next / view.zoom
  return { zoom: next, offset: clampOffset(natural, frame, next, { x: view.offset.x * grown, y: view.offset.y * grown }) }
}
