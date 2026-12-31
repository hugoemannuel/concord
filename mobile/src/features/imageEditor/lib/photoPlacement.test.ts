import { ORIGINAL, rotateRight } from './editState'
import { photoPlacement } from './photoPlacement'
import { viewportOf } from './viewport'

const natural = { width: 4000, height: 2000 }
const room = { width: 200, height: 200 }

describe('photoPlacement', () => {
  it('inteira: ocupa o palco, aberta no dobro da tela e nunca no tamanho da foto', () => {
    const at = photoPlacement(natural, ORIGINAL, viewportOf(natural, ORIGINAL, room, false), room)
    expect(at).toMatchObject({ width: 400, height: 200, left: -100, top: -50 })
    expect(at.transform).toEqual([{ rotate: '0deg' }, { scaleX: 0.5 }, { scaleY: 0.5 }])
  })

  it('recorte ampliado muda só a escala, não a caixa que o Android abre', () => {
    const state = { ...ORIGINAL, crop: { x: 0, y: 0, w: 0.05, h: 0.1 } }
    const at = photoPlacement(natural, state, viewportOf(natural, state, room, false), room)
    expect(at).toMatchObject({ width: 400, height: 200 })
    // O canto de cima da foto fica no canto do palco: centro (2000, 1000) na escala 1.
    expect(at.left + at.width / 2).toBe(2000)
    expect(at.top + at.height / 2).toBe(1000)
  })

  it('girada e espelhada, gira em volta do centro', () => {
    const state = { ...rotateRight(ORIGINAL), flip: true }
    const at = photoPlacement(natural, state, viewportOf(natural, state, room, true), room)
    expect(at.transform).toEqual([{ rotate: '90deg' }, { scaleX: -0.5 }, { scaleY: 0.5 }])
    expect([at.left + 200, at.top + 100]).toEqual([50, 100])
  })
})
