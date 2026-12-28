import { dragAtRest, dragEnd } from './lightboxDrag'

const view = { width: 360, height: 800 }
const both = { prev: true, next: true }
const release = (x: number, y: number, velocityX = 0, velocityY = 0) => ({ x, y, velocityX, velocityY })

describe('arrastar a imagem em tela cheia', () => {
  it('para o lado troca de imagem; sem vizinha, fica', () => {
    expect(dragEnd(release(-120, 10), view, both)).toBe('next')
    expect(dragEnd(release(120, 10), view, both)).toBe('prev')
    expect(dragEnd(release(-120, 10), view, { prev: true, next: false })).toBe('stay')
  })

  it('para cima ou para baixo fecha; pouco movimento volta', () => {
    expect(dragEnd(release(10, 250), view, both)).toBe('close')
    expect(dragEnd(release(10, -250), view, both)).toBe('close')
    expect(dragEnd(release(10, 60), view, both)).toBe('stay')
  })

  it('movimento rápido vale com pouca distância, mas não se o dedo voltou', () => {
    expect(dragEnd(release(-40, 0, -1200), view, both)).toBe('next')
    expect(dragEnd(release(-40, 0, 1200), view, both)).toBe('stay')
  })

  it('acompanha o dedo num eixo só, e resiste sem imagem daquele lado', () => {
    expect(dragAtRest({ x: 80, y: 20 }, both)).toEqual({ scale: 1, x: 80, y: 0 })
    expect(dragAtRest({ x: 80, y: 20 }, { prev: false, next: true })).toEqual({ scale: 1, x: 20, y: 0 })
    expect(dragAtRest({ x: 5, y: -90 }, both)).toEqual({ scale: 1, x: 0, y: -90 })
  })
})
