import { describe, expect, it } from 'vitest'
import { areaFromPoint, hexToHsv, hueFromPoint, hsvToHex, parseHexInput, stepArea, stepHue } from './hsv'

describe('hexToHsv e hsvToHex', () => {
  it('ida e volta das cores puras', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#1f97e6', '#7c4dbd']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })
  it('vermelho é matiz 0, saturação e brilho cheios', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 })
  })
  it('azul é matiz 240', () => {
    expect(hexToHsv('#0000ff').h).toBe(240)
  })
  it('cinza não tem saturação', () => {
    expect(hexToHsv('#808080').s).toBe(0)
  })
  it('matiz 360 é o mesmo que 0', () => {
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000')
  })
})

describe('parseHexInput', () => {
  it.each([
    ['#AABBCC', '#aabbcc'],
    ['aabbcc', '#aabbcc'],
    ['  #abc ', '#aabbcc'],
    ['F0a', '#ff00aa']
  ])('aceita %j', (input, want) => {
    expect(parseHexInput(input)).toBe(want)
  })
  it.each(['', '#', '#ab', '#abcd', '#aabbccdd', 'red', '#ggg', 'url(x)'])('recusa %j', (input) => {
    expect(parseHexInput(input)).toBeNull()
  })
})

describe('stepArea', () => {
  const mid = { h: 120, s: 0.5, v: 0.5 }
  it('setas mexem saturação (lados) e brilho (cima e baixo)', () => {
    expect(stepArea(mid, 'ArrowRight', false)).toEqual({ h: 120, s: 0.51, v: 0.5 })
    expect(stepArea(mid, 'ArrowLeft', false)).toEqual({ h: 120, s: 0.49, v: 0.5 })
    expect(stepArea(mid, 'ArrowUp', false)).toEqual({ h: 120, s: 0.5, v: 0.51 })
    expect(stepArea(mid, 'ArrowDown', false)).toEqual({ h: 120, s: 0.5, v: 0.49 })
  })
  it('com Shift (ou Page) o passo é de 10%', () => {
    expect(stepArea(mid, 'ArrowRight', true)?.s).toBeCloseTo(0.6)
    expect(stepArea(mid, 'PageUp', false)?.v).toBeCloseTo(0.6)
    expect(stepArea(mid, 'PageDown', false)?.v).toBeCloseTo(0.4)
  })
  it('não passa dos limites', () => {
    expect(stepArea({ h: 0, s: 1, v: 0 }, 'ArrowRight', true)?.s).toBe(1)
    expect(stepArea({ h: 0, s: 1, v: 0 }, 'ArrowDown', true)?.v).toBe(0)
  })
  it('Home e End vão aos cantos da saturação', () => {
    expect(stepArea(mid, 'Home', false)?.s).toBe(0)
    expect(stepArea(mid, 'End', false)?.s).toBe(1)
  })
  it('outra tecla não é da área', () => {
    expect(stepArea(mid, 'a', false)).toBeNull()
  })
})

describe('stepHue', () => {
  it('dá a volta no círculo', () => {
    expect(stepHue(359, 'ArrowRight', false)).toBe(0)
    expect(stepHue(0, 'ArrowLeft', false)).toBe(359)
    expect(stepHue(100, 'ArrowUp', true)).toBe(110)
    expect(stepHue(100, 'x', false)).toBeNull()
  })
})

describe('areaFromPoint', () => {
  const rect = { left: 10, top: 20, width: 200, height: 100 }
  it('esquerda é sem saturação; topo é brilho cheio', () => {
    expect(areaFromPoint(10, 20, rect)).toEqual({ s: 0, v: 1 })
    expect(areaFromPoint(210, 120, rect)).toEqual({ s: 1, v: 0 })
    expect(areaFromPoint(110, 70, rect)).toEqual({ s: 0.5, v: 0.5 })
  })
  it('fora da área fica na borda', () => {
    expect(areaFromPoint(-50, 500, rect)).toEqual({ s: 0, v: 0 })
  })
  it('área sem tamanho não divide por zero', () => {
    expect(areaFromPoint(0, 0, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ s: 0, v: 1 })
  })
})

describe('hueFromPoint', () => {
  const rect = { left: 0, width: 360 }
  it('da esquerda (0) à direita (359)', () => {
    expect(hueFromPoint(0, rect)).toBe(0)
    expect(hueFromPoint(180, rect)).toBe(180)
    expect(hueFromPoint(999, rect)).toBe(359)
    expect(hueFromPoint(-5, rect)).toBe(0)
    expect(hueFromPoint(10, { left: 0, width: 0 })).toBe(0)
  })
})
