import { describe, expect, it } from 'vitest'
import { stillImageType } from './imageKind'

const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0))
const chunk = (type: string, size: number): number[] => [
  0, 0, size >> 8, size & 255, ...ascii(type), ...new Array(size + 4).fill(0)
]
const png = (...chunks: number[][]): Uint8Array =>
  new Uint8Array([0x89, ...ascii('PNG\r\n\x1a\n'), ...chunk('IHDR', 13), ...chunks.flat()])
const webp = (type: string, flags = 0): Uint8Array =>
  new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP'), ...ascii(type), 10, 0, 0, 0, flags, 0, 0, 0])

describe('stillImageType', () => {
  it('reconhece JPEG, PNG e WebP parados', () => {
    expect(stillImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe1]))).toBe('image/jpeg')
    expect(stillImageType(png(chunk('iCCP', 700), chunk('IDAT', 4)))).toBe('image/png')
    expect(stillImageType(png())).toBe('image/png')
    expect(stillImageType(webp('VP8 '))).toBe('image/webp')
    expect(stillImageType(webp('VP8X', 0x10))).toBe('image/webp')
  })

  it('animado, GIF, outro formato e vazio não são editáveis', () => {
    expect(stillImageType(png(chunk('acTL', 8), chunk('IDAT', 4)))).toBeNull()
    expect(stillImageType(webp('VP8X', 0x12))).toBeNull()
    expect(stillImageType(new Uint8Array(ascii('GIF89a')))).toBeNull()
    expect(stillImageType(new Uint8Array())).toBeNull()
  })

  it('lê certo um pedaço que começa no meio de um buffer', () => {
    const file = png(chunk('acTL', 8))
    const wrapped = new Uint8Array([9, 9, 9, ...file])
    expect(stillImageType(wrapped.subarray(3))).toBeNull()
  })
})
