import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  codecChoices,
  screenCodecOptions,
  H265_LAYER_KEY
} from './screenCodec'
import type { ScreenCodecSupport } from './screenCodecSupport'

afterEach(() => vi.unstubAllGlobals())

const support = (partial: Partial<ScreenCodecSupport>): ScreenCodecSupport => ({
  av1: null,
  h265: null,
  h264: null,
  vp8: 'software',
  ...partial
})
const all = support({ av1: 'hardware', h265: 'hardware', h264: 'hardware' })
const h265Card = support({ av1: 'software', h265: 'hardware', h264: 'hardware' })
const h264Card = support({ av1: 'software', h265: null, h264: 'hardware' })
const cpuOnly = support({ av1: 'software', h264: 'software' })
const vp8Only = support({})

describe('screenCodecOptions: automático = melhor da placa de vídeo', () => {
  it('AV1 na placa: AV1, com H.264 de reserva para quem não decodifica', () => {
    expect(screenCodecOptions(all)).toEqual({
      videoCodec: 'av1',
      backupCodec: { codec: 'h264' }
    })
  })

  it('sem AV1 na placa, com H.265: H.265, com H.264 de reserva', () => {
    expect(screenCodecOptions(h265Card)).toEqual({
      videoCodec: 'h265',
      backupCodec: { codec: 'h264' }
    })
  })

  it('só H.264 na placa: H.264 com VP8 de reserva', () => {
    expect(screenCodecOptions(h264Card)).toEqual({
      videoCodec: 'h264',
      backupCodec: { codec: 'vp8' }
    })
  })

  it('nada na placa: H.264 pelo processador; AV1/H.265 por software nunca', () => {
    expect(screenCodecOptions(cpuOnly)).toEqual({
      videoCodec: 'h264',
      backupCodec: { codec: 'vp8' }
    })
    expect(
      screenCodecOptions(support({ h265: 'software', h264: 'software' })).videoCodec
    ).toBe('h264')
  })

  it('sem H.264 no navegador: VP8 sem reserva', () => {
    expect(screenCodecOptions(vp8Only)).toEqual({ videoCodec: 'vp8', backupCodec: false })
  })

  it('AV1/H.265 na placa sem H.264: reserva VP8', () => {
    expect(screenCodecOptions(support({ h265: 'hardware' }))).toEqual({
      videoCodec: 'h265',
      backupCodec: { codec: 'vp8' }
    })
  })

  it('regressão: com a camada extra de 720p pula AV1 e H.265 (no H.265 caía para VP8)', () => {
    expect(screenCodecOptions(all, true).videoCodec).toBe('h264')
    expect(screenCodecOptions(h265Card, true).videoCodec).toBe('h264')
    expect(
      screenCodecOptions(support({ av1: 'hardware', h264: 'hardware' }), true).videoCodec
    ).toBe('h264')
  })
})

describe('screenCodecOptions: codecs que falharam nesta live', () => {
  it('H.265 trocou sozinho: republica em H.264; H.264 falhou: VP8', () => {
    expect(screenCodecOptions(h265Card, false, ['h265'])).toEqual({
      videoCodec: 'h264',
      backupCodec: { codec: 'vp8' }
    })
    expect(screenCodecOptions(h264Card, false, ['h264'])).toEqual({
      videoCodec: 'vp8',
      backupCodec: false
    })
  })

  it('flag de teste: H.265 com a camada extra', () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === H265_LAYER_KEY ? '1' : null) })
    expect(screenCodecOptions(h265Card, true).videoCodec).toBe('h265')
  })
})

describe('escolha de codec de versões antigas', () => {
  // Regressão: quem tinha VP8 (ou H.264) salvo ficaria preso nele depois que a opção saiu.
  it('não vale mais: continua o melhor da placa', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'vp8' })
    expect(screenCodecOptions(all).videoCodec).toBe('av1')
    expect(screenCodecOptions(h265Card).videoCodec).toBe('h265')
  })
})

describe('codecChoices', () => {
  it('AV1 e H.265 só na placa; H.264 também pelo processador; VP8 sempre', () => {
    expect(codecChoices(cpuOnly)).toEqual({
      av1: false,
      h265: false,
      h264: true,
      vp8: true
    })
    expect(codecChoices(all)).toEqual({ av1: true, h265: true, h264: true, vp8: true })
  })
})
