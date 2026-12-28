import { texturePath } from './cardTexture'

const segments = (texture: string, w: number, h: number): string[] => texturePath(texture, w, h)!.path.split('M').filter(Boolean)

describe('texturePath', () => {
  it('pontos e grade cobrem o cartão inteiro, de ponta a ponta', () => {
    expect(segments('dots', 24, 36)).toHaveLength(2 * 3)
    expect(segments('grid', 32, 48)).toHaveLength(2 + 3)
    expect(segments('grid', 32, 48).at(-1)).toBe('0 32.5H32')
  })

  it('as listras chegam ao canto de baixo à direita', () => {
    const last = segments('lines', 90, 90).at(-1)!
    expect(Number(last.split(' ')[0])).toBeGreaterThan(90 + 90 - 13)
  })

  it('sem textura, desconhecida ou granulado: nenhum caminho', () => {
    for (const id of ['none', 'xadrez', 'grain']) expect(texturePath(id, 100, 100)).toBeNull()
  })
})
