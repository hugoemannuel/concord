import { describe, expect, it } from 'vitest'
import { IMAGE_POSITIONS, imagePositionCss } from './imagePosition'

describe('imagePosition', () => {
  it('nove posições, com o centro no meio da grade', () => {
    expect(IMAGE_POSITIONS).toHaveLength(9)
    expect(IMAGE_POSITIONS[4]).toMatchObject({ id: '', css: 'center' })
    expect(new Set(IMAGE_POSITIONS.map((p) => p.css)).size).toBe(9)
  })

  it('só sai CSS da lista: texto de fora vira o centro', () => {
    expect(imagePositionCss('top-left')).toBe('left top')
    expect(imagePositionCss('bottom')).toBe('center bottom')
    expect(imagePositionCss(undefined)).toBe('center')
    expect(imagePositionCss('0 0; background: url(x)')).toBe('center')
  })
})
