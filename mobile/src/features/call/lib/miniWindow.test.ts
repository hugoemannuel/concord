import { MINI, miniLeaving, miniRest } from './miniWindow'

const area = { width: 360, height: 780, top: 30, bottom: 20 }

describe('miniRest', () => {
  it('dentro da tela, fica onde a pessoa soltou', () => {
    expect(miniRest({ x: -80, y: -200 }, area)).toEqual({ x: -80, y: -200 })
  })

  // Regressão: dava para soltar a miniatura fora da tela, e ela sumia sem parar de assistir.
  it('para fora, volta para a borda, longe das barras do sistema', () => {
    const corner = miniRest({ x: -900, y: -900 }, area)
    expect(360 - MINI.right - MINI.width + corner.x).toBe(12)
    expect(780 - MINI.bottom - MINI.height + corner.y).toBe(30 + 12)
    const bottom = miniRest({ x: 900, y: 900 }, area)
    expect(bottom.x).toBe(0)
    expect(MINI.bottom - bottom.y).toBe(20 + 12)
  })
})

describe('miniLeaving', () => {
  it('metade para fora de um dos lados: sai', () => {
    expect(miniLeaving({ x: 110, y: 0 }, 0, area)).toBe('right')
    expect(miniLeaving({ x: -300, y: 0 }, 0, area)).toBe('left')
    expect(miniLeaving({ x: 60, y: 0 }, 0, area)).toBeNull()
  })

  it('empurrada para fora com força, sai antes; empurrada para dentro, não', () => {
    expect(miniLeaving({ x: 40, y: 0 }, 1500, area)).toBe('right')
    expect(miniLeaving({ x: 40, y: 0 }, -1500, area)).toBeNull()
    // Atravessar a tela depressa não é sair dela.
    expect(miniLeaving({ x: -100, y: 0 }, -2500, area)).toBeNull()
  })

  it('para cima ou para baixo nunca sai', () => {
    expect(miniLeaving({ x: 0, y: 900 }, 0, area)).toBeNull()
  })
})
