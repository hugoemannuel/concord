// O que fica por cima da foto. As posições vão de 0 a 1 dentro da imagem como ela aparece (já girada).
import type { Point } from './cropBox'

export interface StrokeLayer {
  kind: 'stroke'
  color: string
  /** Espessura em relação ao lado maior da imagem. */
  width: number
  points: Point[]
}

export type Layer = StrokeLayer

/** A camada depois de a foto girar 90° no sentido horário. */
export const turnLayer = (layer: Layer): Layer => ({
  ...layer,
  points: layer.points.map((p) => ({ x: 1 - p.y, y: p.x }))
})

/** A camada depois de a foto ser espelhada na horizontal. */
export const mirrorLayer = (layer: Layer): Layer => ({
  ...layer,
  points: layer.points.map((p) => ({ x: 1 - p.x, y: p.y }))
})
