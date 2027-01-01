import { describe, expect, it } from 'vitest'
import { ResizeDrag } from './resizeDrag'

const at = (x: number, y = 0): { x: number; y: number } => ({ x, y })

describe('ResizeDrag', () => {
  it('devolve o tamanho a cada movimento e, ao soltar, o último', () => {
    const drag = new ResizeDrag()
    drag.down(1, at(100), (p) => p.x * 2)
    expect(drag.move(1, at(150))).toBe(300)
    expect(drag.move(1, at(160))).toBe(320)
    expect(drag.end(1)).toBe(320)
    expect(drag.end(1)).toBeNull()
  })
  it('clique (sem arrastar) não muda nada: o duplo clique é outra coisa', () => {
    const drag = new ResizeDrag()
    drag.down(1, at(100), (p) => p.x)
    expect(drag.move(1, at(101))).toBeNull()
    expect(drag.end(1)).toBeNull()
  })
  it('outro dedo não interfere no arrasto', () => {
    const drag = new ResizeDrag()
    drag.down(1, at(0), (p) => p.x)
    expect(drag.move(2, at(50))).toBeNull()
    drag.down(2, at(0), () => -1)
    expect(drag.move(1, at(50))).toBe(50)
    expect(drag.end(2)).toBeNull()
    expect(drag.end(1)).toBe(50)
  })
  it('a alça sumiu no meio do arrasto: ele acaba, e a próxima não o continua', () => {
    const drag = new ResizeDrag()
    drag.down(1, at(0), (p) => p.x)
    drag.move(1, at(50))
    expect(drag.abandon()).toBe(true)
    expect(drag.move(1, at(90))).toBeNull()
    expect(drag.end(1)).toBeNull()
    expect(drag.down(1, at(0), (p) => p.x)).toBe(true)
  })
  it('largar sem ter mudado nada não tem o que desfazer', () => {
    const drag = new ResizeDrag()
    expect(drag.abandon()).toBe(false)
    drag.down(1, at(0), (p) => p.x)
    expect(drag.abandon()).toBe(false)
  })
})
