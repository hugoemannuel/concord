import type { FlybyPass } from './flyby'
import type { Gift } from './giftDrop'
import { fromSleigh } from './sleighDrop'
import { giftPath, poseStops, sleighPath, sleighWidth } from './stage'

const phone = { w: 360, h: 800 }
const pass: FlybyPass = { fromLeft: true, top: 20, rise: 5, scale: 1, duration: 10, golden: false }
const gift: Gift = { id: 1, kind: 'comum', art: 0, left: 50, size: 48, duration: 10, delay: 0, sway: 20, spin: 10 }
const last = <T,>(list: T[]): T => list[list.length - 1]

describe('o trenó na tela', () => {
  it('entra e sai por fora, no sentido sorteado; o dourado é maior', () => {
    const sw = sleighWidth(phone.w, false)
    expect(sw).toBeGreaterThanOrEqual(176)
    expect(sleighWidth(phone.w, true)).toBeGreaterThan(sw)
    expect(sleighPath(pass, phone).x.outputRange).toEqual([-1.25 * sw, phone.w + 0.25 * sw])
    expect(sleighPath({ ...pass, fromLeft: false }, phone).x.outputRange).toEqual([phone.w + 0.25 * sw, -1.25 * sw])
  })

  it('ondula em volta da altura sorteada, sem sair da tela', () => {
    const { outputRange } = sleighPath(pass, phone).y
    expect(outputRange[0]).toBeCloseTo((0.2 - 0.024) * phone.h)
    expect(Math.min(...outputRange)).toBeGreaterThan(0)
    expect(Math.max(...outputRange)).toBeLessThan(phone.h / 2)
  })

  it('o braço do Papai Noel sobe na hora de cada arremesso', () => {
    const { inputRange, outputRange } = poseStops([3, 6], 10)
    expect(outputRange).toEqual([0, 0, 1, 1, 0, 0, 1, 1, 0, 0])
    expect([...inputRange].sort((a, b) => a - b)).toEqual(inputRange)
    expect(inputRange[1]).toBeCloseTo(0.285)
  })
})

describe('os presentes na tela', () => {
  it('cai de cima até sair por baixo', () => {
    const path = giftPath(gift, phone)
    expect(path.left).toBe(180)
    expect(path.top).toBeLessThan(-gift.size)
    expect(path.top + last(path.y.outputRange)).toBeGreaterThanOrEqual(phone.h)
  })

  it('o dourado sai da altura do trenó', () => {
    expect(giftPath({ ...gift, fromTop: 25 }, phone).top).toBe(200)
  })

  it.each([true, false])('o jogado sai de perto do trenó naquela hora (da esquerda: %s)', (fromLeft) => {
    const flight = { ...pass, fromLeft }
    const [thrown] = fromSleigh([gift], flight, () => 0.5)
    const path = giftPath(thrown, phone)
    const { f } = thrown.toss!
    const sw = sleighWidth(phone.w, false)
    const [from, to] = sleighPath(flight, phone).x.outputRange
    const sleighLeft = from + (to - from) * f
    const center = path.left + thrown.size / 2
    expect(center).toBeGreaterThan(sleighLeft)
    expect(center).toBeLessThan(sleighLeft + sw)
    // Sai da traseira: atrás do meio do trenó.
    expect(fromLeft ? center < sleighLeft + sw / 2 : center > sleighLeft + sw / 2).toBe(true)
    expect(path.y.outputRange[1]).toBeLessThan(0)
  })
})
