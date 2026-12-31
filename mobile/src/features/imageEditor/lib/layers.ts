// O que fica por cima da foto. As posições vão de 0 a 1 dentro da imagem como ela aparece (já girada).
import type { SkImage } from '@shopify/react-native-skia'
import type { Point } from './cropBox'

/** Figurinha ou emoji já aberto, pronto para o canvas. */
export type Picture = SkImage

export interface StrokeLayer {
  kind: 'stroke'
  color: string
  /** Espessura em relação ao lado maior da imagem. */
  width: number
  points: Point[]
}

/** Uma peça que se arrasta, aumenta e gira; `x` e `y` são o centro dela. */
export interface Placed extends Point {
  id: string
  /** Em relação ao lado maior da imagem: a altura da letra ou o lado maior da figurinha. */
  size: number
  /** Em radianos, no sentido horário. */
  angle: number
}

export interface TextLayer extends Placed {
  kind: 'text'
  text: string
  color: string
  /** Com fundo: a cor vai para a caixa, e a letra fica preta ou branca. */
  filled: boolean
}

export interface PictureLayer extends Placed {
  kind: 'picture'
  picture: Picture
  /** Largura dividida pela altura. */
  aspect: number
  label: string
}

export type PlacedLayer = TextLayer | PictureLayer
export type Layer = StrokeLayer | PlacedLayer

export const isPlaced = (layer: Layer): layer is PlacedLayer => layer.kind !== 'stroke'

/** Como o leitor de tela chama a peça. */
export const layerName = (item: PlacedLayer): string =>
  item.kind === 'text' ? `Texto: ${item.text}` : `Figurinha: ${item.label}`

let sequence = 0
/** Identifica a peça enquanto o app está aberto. */
export const newLayerId = (): string => `camada-${++sequence}`

const turnPoint = ({ x, y }: Point): Point => ({ x: 1 - y, y: x })
const mirrorPoint = ({ x, y }: Point): Point => ({ x: 1 - x, y })

/** A camada depois de a foto girar 90° no sentido horário. */
export function turnLayer(layer: Layer): Layer {
  if (!isPlaced(layer)) return { ...layer, points: layer.points.map(turnPoint) }
  return { ...layer, ...turnPoint(layer), angle: normalAngle(layer.angle + Math.PI / 2) }
}

/** A camada depois de a foto ser espelhada: a peça muda de lado, mas o texto continua legível. */
export function mirrorLayer(layer: Layer): Layer {
  if (!isPlaced(layer)) return { ...layer, points: layer.points.map(mirrorPoint) }
  return { ...layer, ...mirrorPoint(layer), angle: normalAngle(-layer.angle) }
}

/** O mesmo ângulo entre -180° e 180°. */
export function normalAngle(angle: number): number {
  const turn = 2 * Math.PI
  return angle - turn * Math.round(angle / turn)
}

/** Troca a peça de mesmo id; se é nova, entra por cima de tudo. */
export function putLayer(layers: Layer[], next: PlacedLayer): Layer[] {
  const same = (l: Layer): boolean => isPlaced(l) && l.id === next.id
  return layers.some(same) ? layers.map((l) => (same(l) ? next : l)) : [...layers, next]
}

export const dropLayer = (layers: Layer[], id: string): Layer[] => layers.filter((l) => !isPlaced(l) || l.id !== id)

export const findLayer = (layers: Layer[], id: string | null): PlacedLayer | null =>
  layers.filter(isPlaced).find((l) => l.id === id) ?? null
