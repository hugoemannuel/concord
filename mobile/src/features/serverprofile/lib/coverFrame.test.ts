import { coverFrame } from './coverFrame'

const box = { width: 100, height: 200 }
const wide = { width: 400, height: 200 }

describe('coverFrame', () => {
  it('no centro ou sem os tamanhos, a imagem se ajeita sozinha', () => {
    expect(coverFrame(box, wide, '')).toBeNull()
    expect(coverFrame(box, wide, undefined)).toBeNull()
    expect(coverFrame(null, wide, 'left')).toBeNull()
    expect(coverFrame(box, { width: 0, height: 0 }, 'left')).toBeNull()
  })

  it('cobre a área e mostra o lado escolhido', () => {
    expect(coverFrame(box, wide, 'left')).toEqual({ width: 400, height: 200, left: 0, top: 0 })
    expect(coverFrame(box, wide, 'bottom-right')).toEqual({ width: 400, height: 200, left: -300, top: 0 })
    expect(coverFrame(box, wide, 'top')).toEqual({ width: 400, height: 200, left: -150, top: 0 })
  })

  it('imagem em pé: a sobra é na altura', () => {
    expect(coverFrame({ width: 200, height: 100 }, { width: 100, height: 200 }, 'bottom')).toEqual({ width: 200, height: 400, left: 0, top: -300 })
  })
})
