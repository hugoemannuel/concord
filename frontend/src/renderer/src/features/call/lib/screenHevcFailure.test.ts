import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setHevcOfferRefused } from './hevcReceive'
import {
  hevcFailureDetail,
  reportHevcDecodeFailure,
  takeHevcDecodeFailure,
  type HevcFailure
} from './screenHevcFailure'

const failure = (over: Partial<HevcFailure> = {}): HevcFailure => ({
  rates: {
    codec: 'h265',
    decoder: 'ExternalDecoder (D3D11VideoDecoder)',
    receivedFps: 12.9,
    decodedFps: 0.4,
    decodeMs: 3,
    lossRatio: 0
  },
  cardFails: true,
  action: 'passou para a reserva',
  ...over
})
const GTX = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 970 Direct3D11 vs_5_0 ps_5_0, D3D11)'

beforeEach(() => {
  takeHevcDecodeFailure('bia')
})
afterEach(() => vi.useRealTimers())

describe('reportHevcDecodeFailure', () => {
  it('grava a marca no processo principal e deixa o evento para a telemetria da live (uma vez)', () => {
    const api = { hevcDecodeFailed: vi.fn() }
    expect(reportHevcDecodeFailure('bia', failure(), GTX, api)).toBe(true)
    expect(api.hevcDecodeFailed).toHaveBeenCalledTimes(1)
    expect(takeHevcDecodeFailure('bia')).toBe(hevcFailureDetail(failure()))
    expect(takeHevcDecodeFailure('bia')).toBeNull()
    expect(takeHevcDecodeFailure('caio')).toBeNull()
  })

  it('regressão: o decodificador caiu uma vez (o processo de vídeo reiniciou): avisa sem marcar a placa boa', () => {
    const api = { hevcDecodeFailed: vi.fn() }
    const first = failure({ cardFails: false, action: 'reassinou' })
    expect(reportHevcDecodeFailure('bia', first, GTX, api)).toBe(true)
    expect(api.hevcDecodeFailed).not.toHaveBeenCalled()
    expect(takeHevcDecodeFailure('bia')).toBe(hevcFailureDetail(first))
  })

  it('com o driver de vídeo fora do ar (Basic Render Driver) não marca nem avisa', () => {
    const api = { hevcDecodeFailed: vi.fn() }
    const basic = 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)'
    expect(reportHevcDecodeFailure('bia', failure(), basic, api)).toBe(false)
    expect(api.hevcDecodeFailed).not.toHaveBeenCalled()
    expect(takeHevcDecodeFailure('bia')).toBeNull()
  })

  it('no navegador (sem o app): só o evento, dizendo que não há marca', () => {
    expect(reportHevcDecodeFailure('bia', failure(), GTX, undefined)).toBe(true)
    expect(takeHevcDecodeFailure('bia')).toBe(`${hevcFailureDetail(failure())} (navegador, sem marca)`)
  })

  it('regressão: evento que ninguém levou não vai parar numa live de outra chamada', () => {
    vi.useFakeTimers()
    reportHevcDecodeFailure('bia', failure(), GTX, { hevcDecodeFailed: vi.fn() })
    vi.advanceTimersByTime(5 * 60_000)
    expect(takeHevcDecodeFailure('bia')).toBeNull()
  })
})

describe('hevcFailureDetail', () => {
  it('só números técnicos e o que o app fez', () => {
    expect(hevcFailureDetail(failure())).toBe(
      'h265: 12,9 chegam, 0,4 decodificados por segundo; passou para a reserva'
    )
    const by = (decoder: string): string =>
      hevcFailureDetail(failure({ rates: { ...failure().rates, decoder }, action: 'reassinou' }))
    expect(by('NullVideoDecoder (fallback from: ExternalDecoder (D3D11VideoDecoder))')).toBe(
      'h265: 12,9 chegam, 0,4 decodificados por segundo; decodificador caiu; reassinou'
    )
    expect(by('NullVideoDecoder')).toBe(
      'h265: 12,9 chegam, 0,4 decodificados por segundo; sem decodificador; reassinou'
    )
  })

  it('o navegador não deixou tirar o H.265 da oferta: o evento diz (é por isso que ele continua vindo)', () => {
    setHevcOfferRefused(true)
    expect(hevcFailureDetail(failure({ action: 'reassinou' }))).toBe(
      'h265: 12,9 chegam, 0,4 decodificados por segundo; reassinou; oferta sem H.265 recusada'
    )
    setHevcOfferRefused(false)
  })
})
