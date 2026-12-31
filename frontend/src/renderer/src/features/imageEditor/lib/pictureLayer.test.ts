import { describe, expect, it } from 'vitest'
import type { Picture } from './layers'
import { newPicture, pictureBox } from './pictureLayer'

const image = { width: 1000, height: 500 }
const picked = (width: number, height: number): { picture: Picture; label: string } => ({
  picture: { width, height } as Picture,
  label: 'gato'
})

describe('figurinha da foto', () => {
  it('nasce no meio do que está à vista, com 30% dele, na proporção do arquivo', () => {
    const view = { x: 500, y: 0, w: 500, h: 500 }
    const layer = newPicture({ x: 0.5, y: 0, w: 0.5, h: 1 }, view, image, picked(200, 100))
    expect(layer).toMatchObject({ kind: 'picture', label: 'gato', x: 0.75, y: 0.5, size: 0.15, aspect: 2 })
    expect(pictureBox(layer, image)).toEqual({ width: 150, height: 75 })
    expect(pictureBox({ ...layer, aspect: 0.5 }, image)).toEqual({ width: 75, height: 150 })
  })
})
