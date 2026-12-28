import { fractionOf, valueAt } from './sliderValue'

const LEVEL = { min: 1, max: 100, step: 5 }

describe('régua', () => {
  it('o dedo cai no passo mais perto e as pontas alcançam o mínimo e o máximo', () => {
    expect(valueAt(0, 200, LEVEL)).toBe(1)
    expect(valueAt(200, 200, LEVEL)).toBe(100)
    expect(valueAt(100, 200, LEVEL)).toBe(50)
    expect(valueAt(63, 200, LEVEL)).toBe(30)
  })

  it('fora da régua vale a ponta; sem medida ainda, o mínimo', () => {
    expect(valueAt(-50, 200, LEVEL)).toBe(1)
    expect(valueAt(999, 200, LEVEL)).toBe(100)
    expect(valueAt(10, 0, LEVEL)).toBe(1)
  })

  it('passo quebrado não deixa ruído', () => {
    expect(valueAt(60, 200, { min: 0, max: 1, step: 0.1 })).toBe(0.3)
  })

  it('preenchimento de 0 a 1', () => {
    expect(fractionOf(50, { min: 0, max: 200 })).toBe(0.25)
    expect(fractionOf(500, { min: 0, max: 200 })).toBe(1)
    expect(fractionOf(1, { min: 1, max: 1 })).toBe(0)
  })
})
