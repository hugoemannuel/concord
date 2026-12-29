import { extendStroke, MAX_POINTS, mediaRect, strokeLook, strokePath, strokeUnder, toDrawPoint, type DrawPoint, type DrawStroke } from './drawing'

const stroke = (id: string, user: string, ...points: DrawPoint[]): DrawStroke => ({ id, sharer_id: 'u1', user_id: user, tool: 'pen', color: '#fff', width: 4, points, created_at: 0 })

describe('onde o desenho cai', () => {
  it('a imagem fica centrada: faixas em cima e embaixo ou dos lados', () => {
    expect(mediaRect({ width: 360, height: 800 }, 16 / 9)).toEqual({ x: 0, y: 298.75, width: 360, height: 202.5 })
    expect(mediaRect({ width: 800, height: 360 }, 1)).toEqual({ x: 220, y: 0, width: 360, height: 360 })
  })

  it('o mesmo ponto da imagem vale em qualquer tamanho; na faixa preta, encosta na borda', () => {
    const rect = mediaRect({ width: 800, height: 360 }, 1)
    expect(toDrawPoint(400, 180, rect)).toEqual({ x: 0.5, y: 0.5 })
    expect(toDrawPoint(0, 400, rect)).toEqual({ x: 0, y: 1 })
  })
})

describe('traço', () => {
  const rect = { x: 10, y: 0, width: 100, height: 100 }
  it('um toque vira uma bolinha e o arrasto uma curva', () => {
    expect(strokePath([], rect)).toBe('')
    expect(strokePath([{ x: 0, y: 0 }], rect)).toBe('M10 0 L10.01 0')
    expect(strokePath([{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0 }], rect)).toBe('M10 0 Q60 50 85 25 L110 0')
  })

  it('não repete pontos colados nem passa do que cabe numa mensagem', () => {
    const one = extendStroke([], { x: 0.5, y: 0.5 })
    expect(extendStroke(one, { x: 0.5001, y: 0.5 })).toBe(one)
    let points: DrawPoint[] = []
    for (let i = 0; i < 2000; i++) points = extendStroke(points, { x: (i % 100) / 100, y: Math.floor(i / 100) / 100 })
    expect(points).toHaveLength(MAX_POINTS)
    expect(JSON.stringify(points).length).toBeLessThan(40_000)
  })

  it('marca-texto é largo e transparente; o laser, um pouco mais grosso', () => {
    expect(strokeLook({ tool: 'highlighter', width: 4 })).toEqual({ strokeWidth: 14, opacity: 0.4, cap: 'square' })
    expect(strokeLook({ tool: 'laser', width: 4 })).toEqual({ strokeWidth: 6, opacity: 1, cap: 'round' })
    expect(strokeLook({ tool: 'pen', width: 4 }).strokeWidth).toBe(4)
  })

  it('a borracha pega só o meu traço que está embaixo dela', () => {
    const list = [stroke('a', 'me', { x: 0.5, y: 0.5 }), stroke('b', 'u2', { x: 0.5, y: 0.5 }), stroke('c', 'me', { x: 0.9, y: 0.9 })]
    expect(strokeUnder(list, { x: 0.51, y: 0.5 }, 'me')?.id).toBe('a')
    expect(strokeUnder(list, { x: 0.1, y: 0.1 }, 'me')).toBeUndefined()
  })
})
