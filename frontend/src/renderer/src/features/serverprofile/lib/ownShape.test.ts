import { describe, expect, it } from 'vitest'
import { STARTERS } from '../../appearance/lib/starters'
import { withOwnShape } from './ownShape'

const grafite = STARTERS.find((s) => s.id === 'grafite')!.input

describe('withOwnShape', () => {
  it('num tema pronto do app: a forma padrão, com as cores do servidor', () => {
    const input = withOwnShape(grafite, null)
    expect(input).toMatchObject({ radius: 100, density: 'normal', font: 'outfit' })
    expect(input.background).toBe(grafite.background)
  })

  it('com tema próprio: a forma que a pessoa escolheu', () => {
    const mine = { ...grafite, radius: 160, density: 'comfortable' as const, font: 'serif' as const }
    expect(withOwnShape(grafite, mine)).toMatchObject({ radius: 160, density: 'comfortable', font: 'serif' })
  })

  it('todos os fundos prontos ficam com a mesma forma', () => {
    const shapes = STARTERS.map(({ input }) => withOwnShape(input, null)).map(({ radius, density, font }) => `${radius} ${density} ${font}`)
    expect(new Set(shapes).size).toBe(1)
  })
})
