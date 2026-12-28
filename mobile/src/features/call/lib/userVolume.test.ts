import { peerVolumes, outputVolume, stepVolume, volumePercent } from './userVolume'

describe('userVolume', () => {
  it('silenciado sai em 0; sem ajuste sai em 100%', () => {
    expect(outputVolume({ volume: 0.6, muted: true })).toBe(0)
    expect(outputVolume(undefined)).toBe(1)
    expect(outputVolume({ volume: 0.6, muted: false })).toBe(0.6)
  })

  it('anda de 10 em 10%, sem passar de 0 a 100%', () => {
    expect(stepVolume(1, 1)).toBe(1)
    expect(stepVolume(1, -1)).toBe(0.9)
    expect(stepVolume(0.1, -1)).toBe(0)
    expect(stepVolume(0, -1)).toBe(0)
    expect(stepVolume(0.3, 1)).toBe(0.4)
  })

  it('mostra o volume em porcentagem inteira', () => {
    expect(volumePercent(0.7)).toBe('70%')
    expect(volumePercent(1)).toBe('100%')
  })
})

describe('peerVolumes', () => {
  const volumes = { master: 0.5, music: 0.4, voice: { u1: 2 }, stream: { u1: 0.5 } }

  it('o volume geral vale por cima do de cada pessoa e do da transmissão dela', () => {
    expect(peerVolumes(volumes, { id: 'u1', maestro: false }, true)).toEqual({ voice: 1, stream: 0.25 })
    expect(peerVolumes(volumes, { id: 'u2', maestro: false }, true)).toEqual({ voice: 0.5, stream: 0.5 })
  })

  it('só a música do Maestro baixa quando alguém fala; ensurdecido, silêncio', () => {
    expect(peerVolumes(volumes, { id: 'maestro', maestro: true }, true).voice).toBeCloseTo(0.2)
    expect(peerVolumes(volumes, { id: 'u1', maestro: false }, false)).toEqual({ voice: 0, stream: 0 })
  })
})
