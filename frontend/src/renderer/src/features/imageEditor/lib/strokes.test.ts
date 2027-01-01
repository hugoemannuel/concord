import { describe, expect, it } from 'vitest'
import { extendStroke, strokePath, strokeWidth } from './strokes'

const image = { width: 100, height: 200 }

describe('riscos', () => {
  it('soma o ponto e ignora o que quase não andou', () => {
    const one = extendStroke([], { x: 0.5, y: 0.5 })
    expect(extendStroke(one, { x: 0.5001, y: 0.5 })).toBe(one)
    expect(extendStroke(one, { x: 0.6, y: 0.5 })).toHaveLength(2)
  })

  it('o caminho sai em pixels da imagem: nada, bolinha e curva', () => {
    expect(strokePath([], image)).toBe('')
    expect(strokePath([{ x: 0.5, y: 0.5 }], image)).toBe('M50 100 L50.01 100')
    expect(
      strokePath(
        [
          { x: 0, y: 0 },
          { x: 0.5, y: 0.5 },
          { x: 1, y: 0 }
        ],
        image
      )
    ).toBe('M0 0 Q50 100 75 50 L100 0')
  })

  it('a espessura acompanha o lado maior e nunca some', () => {
    expect(strokeWidth(0.01, { width: 4000, height: 1000 })).toBe(40)
    expect(strokeWidth(0.01, { width: 10, height: 10 })).toBe(1)
  })
})
