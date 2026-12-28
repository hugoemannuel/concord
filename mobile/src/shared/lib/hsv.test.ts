import { areaFromPoint, hexToHsv, hsvToHex, hueFromPoint, parseHexInput, percent, stepArea, stepHue } from './hsv'

describe('hsv', () => {
  it('o que a pessoa cola: curto, sem #, com espaço; lixo é recusado', () => {
    expect(parseHexInput(' ABC ')).toBe('#aabbcc')
    expect(parseHexInput('#5865F2')).toBe('#5865f2')
    expect(parseHexInput('#12345')).toBeNull()
    expect(parseHexInput('azul')).toBeNull()
  })

  it('hex → HSV → hex volta na mesma cor', () => {
    for (const hex of ['#5865f2', '#ff0000', '#00ff88', '#123456', '#ffffff', '#000000', '#7f7f7f']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })

  it('o dedo na área: esquerda sem saturação, em cima com todo o brilho; fora da área, a borda', () => {
    const size = { width: 200, height: 100 }
    expect(areaFromPoint(0, 0, size)).toEqual({ s: 0, v: 1 })
    expect(areaFromPoint(100, 50, size)).toEqual({ s: 0.5, v: 0.5 })
    expect(areaFromPoint(999, -20, size)).toEqual({ s: 1, v: 1 })
    expect(areaFromPoint(10, 10, { width: 0, height: 0 })).toEqual({ s: 0, v: 1 })
  })

  it('o dedo na barra de matiz vai de 0 a 359', () => {
    expect(hueFromPoint(0, 300)).toBe(0)
    expect(hueFromPoint(150, 300)).toBe(180)
    expect(hueFromPoint(900, 300)).toBe(359)
    expect(hueFromPoint(5, 0)).toBe(0)
  })

  it('passos do leitor de tela: param nas pontas da área e dão a volta no matiz', () => {
    expect(stepArea({ h: 10, s: 0.98, v: 0.5 }, 's', 1)).toEqual({ h: 10, s: 1, v: 0.5 })
    expect(stepArea({ h: 10, s: 1, v: 0.02 }, 'v', -1)).toEqual({ h: 10, s: 1, v: 0 })
    expect(stepHue(355, 1)).toBe(5)
    expect(stepHue(0, -1)).toBe(350)
    expect(percent(0.504)).toBe('50%')
  })
})
