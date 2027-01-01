import { awayEnd, awayOffset } from './swipeAway'

const still = { x: 0, y: 0, velocityX: 0, velocityY: 0 }

describe('awayEnd', () => {
  it('sai pelos lados e pela borda em que o aviso fica', () => {
    expect(awayEnd({ ...still, x: 90 }, 'down')).toBe('right')
    expect(awayEnd({ ...still, x: -90 }, 'down')).toBe('left')
    expect(awayEnd({ ...still, y: 40 }, 'down')).toBe('down')
    expect(awayEnd({ ...still, y: -40 }, 'up')).toBe('up')
  })

  it('pouco, ou para longe da borda, volta para o lugar', () => {
    expect(awayEnd({ ...still, x: 40 }, 'down')).toBe('stay')
    expect(awayEnd({ ...still, y: -200 }, 'down')).toBe('stay')
    expect(awayEnd({ ...still, y: 200 }, 'up')).toBe('stay')
  })

  it('um empurrão rápido basta; puxando de volta, desiste', () => {
    expect(awayEnd({ ...still, x: 30, velocityX: 1200 }, 'down')).toBe('right')
    expect(awayEnd({ ...still, x: 6, velocityX: 1200 }, 'down')).toBe('stay')
    expect(awayEnd({ ...still, x: 120, velocityX: -1200 }, 'down')).toBe('stay')
  })
})

describe('awayOffset', () => {
  it('segue o dedo, e resiste para longe da borda', () => {
    expect(awayOffset({ x: 50, y: 20 }, 'down')).toEqual({ x: 50, y: 20 })
    expect(Math.abs(awayOffset({ x: 0, y: -100 }, 'down').y)).toBeLessThan(20)
    expect(awayOffset({ x: 0, y: -100 }, 'up').y).toBe(-100)
  })
})
