import { describe, expect, it } from 'vitest'
import { codecImplementation } from './screenStatsFormat'

describe('codecImplementation', () => {
  it.each([
    ['MediaFoundationVideoEncodeAccelerator', undefined, 'Hardware'],
    ['Media Foundation H.264 (Salinha)', undefined, 'Hardware'],
    ['NVENC H.265 (Salinha)', undefined, 'Hardware'],
    ['VaapiVideoEncodeAccelerator', undefined, 'Hardware'],
    ['ExternalEncoder', undefined, 'Hardware'],
    ['D3D11VideoDecoder', undefined, 'Hardware'],
    ['libvpx', undefined, 'Software'],
    ['OpenH264', undefined, 'Software'],
    ['FFmpeg', undefined, 'Software'],
    ['SimulcastEncoderAdapter (libvpx, libvpx)', undefined, 'Software'],
    ['libvpx (fallback from: ExternalEncoder)', undefined, 'Software'],
    ['qualquer', true, 'Hardware'],
    ['ExternalEncoder', false, 'Software']
  ])('%s (eficiente: %s) → %s', (name, powerEfficient, kind) => {
    expect(codecImplementation(name, powerEfficient)).toBe(`${kind} · ${name}`)
  })

  it('sem nome nem pista: nada a mostrar', () => {
    expect(codecImplementation(undefined, undefined)).toBe('—')
    expect(codecImplementation('desconhecido', undefined)).toBe('desconhecido')
  })
})
