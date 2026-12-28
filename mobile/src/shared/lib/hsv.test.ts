import { areaFromPoint, hexToHsv, hsvToHex, hueFromPoint, parseHexInput, percent } from './hsv'

describe('hsv', () => {
  it('vai e volta sem mudar a cor', () => {
    for (const hex of ['#000000', '#ffffff', '#5865f2', '#ff0000', '#34d399']) expect(hsvToHex(hexToHsv(hex))).toBe(hex)
  })

  it('aceita o código curto, sem # e com espaços', () => {
    expect(parseHexInput(' ABC ')).toBe('#aabbcc')
    expect(parseHexInput('#12345')).toBeNull()
  })

  it('o dedo fora da área fica na borda', () => {
    expect(areaFromPoint(0.5, 0.25)).toEqual({ s: 0.5, v: 0.75 })
    expect(areaFromPoint(1.4, -2)).toEqual({ s: 1, v: 1 })
    expect(hueFromPoint(2)).toBe(359)
    expect(percent(0.456)).toBe('46%')
  })
})
