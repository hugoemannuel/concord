import { describe, expect, it } from 'vitest'
import { sliceChannel, toMono } from './pcm'
import { monoWav } from './wav'

describe('sliceChannel', () => {
  it('corta o pedaço e suaviza as pontas', () => {
    const rate = 1000
    const out = sliceChannel(new Float32Array(10_000).fill(1), rate, { startMs: 2000, lengthMs: 3000 })
    expect(out).toHaveLength(3000)
    expect(out[0]).toBe(0)
    expect(out[1500]).toBe(1)
    expect(out[2999]).toBe(0)
  })

  it('passou do fim: fica com o que existe', () => {
    expect(sliceChannel(new Float32Array(100), 1000, { startMs: 50, lengthMs: 1000 })).toHaveLength(50)
  })
})

it('toMono faz a média dos canais', () => {
  const left = Float32Array.of(1, 0)
  expect(toMono([left])).toBe(left)
  expect([...toMono([left, Float32Array.of(0, 0.5)])]).toEqual([0.5, 0.25])
})

it('monoWav: cabeçalho de 16 bits e amostras no limite', () => {
  const wav = monoWav(Float32Array.of(0, 1, -2), 16_000)
  const view = new DataView(wav.buffer)
  expect(String.fromCharCode(...wav.subarray(0, 4), ...wav.subarray(8, 12))).toBe('RIFFWAVE')
  expect([view.getUint32(24, true), view.getUint16(22, true), view.getUint32(40, true)]).toEqual([16_000, 1, 6])
  expect([44, 46, 48].map((at) => view.getInt16(at, true))).toEqual([0, 32767, -32767])
})
