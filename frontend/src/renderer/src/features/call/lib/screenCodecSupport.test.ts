import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  av1WithoutLayers,
  clearScreenCodecCache,
  detectAv1WithoutLayers,
  detectScreenCodecs,
  H264_CONTENT_TYPE,
  MARK_TTL_MS,
  markSoftwareCodec,
  needsHighH264,
  screenCodecSupport,
  softwareMarkedCodecs
} from './screenCodecSupport'
import { setHevcDropped } from './hevcReceive'
import { H264_HIGH_CONTENT_TYPE } from './screenH264Profile'

const H264 = H264_CONTENT_TYPE

const video = { width: 1920, height: 1080, bitrate: 7_000_000, framerate: 60 }
const allCaps = {
  codecs: ['video/VP8', 'video/H264', 'video/H265', 'video/AV1'].map((mimeType) => ({ mimeType }))
}

type Info = { supported: boolean; powerEfficient: boolean }
/** encodingInfo que responde por codec (contentType). */
function api(byCodec: Record<string, Info>) {
  return {
    encodingInfo: vi.fn(async (config: { video: { contentType: string } }) => {
      return byCodec[config.video.contentType] ?? { supported: false, powerEfficient: false }
    })
  }
}
const hw = { supported: true, powerEfficient: true }
const sw = { supported: true, powerEfficient: false }

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v)
  })
  clearScreenCodecCache()
})
afterEach(() => vi.unstubAllGlobals())

describe('screenCodecSupport', () => {
  it('pergunta cada codec no tamanho da live; AV1 no modo de tela do LiveKit (L1T3)', async () => {
    const encoding = api({ 'video/AV1': hw, 'video/H265': hw, [H264]: hw })
    expect(await screenCodecSupport(video, encoding, allCaps)).toEqual({
      av1: 'hardware',
      h265: 'hardware',
      h264: 'hardware',
      vp8: 'software'
    })
    expect(encoding.encodingInfo).toHaveBeenCalledWith({
      type: 'webrtc',
      video: { contentType: 'video/AV1', scalabilityMode: 'L1T3', ...video }
    })
    expect(encoding.encodingInfo).toHaveBeenCalledWith({
      type: 'webrtc',
      video: { contentType: 'video/H265', ...video }
    })
  })

  it('regressão: H.264 perguntado como o WebRTC publica (packetization-mode=1), senão sempre "proc."', async () => {
    // Sem packetization-mode o Chromium compara com o modo 0, que só o OpenH264
    // (processador) anuncia: a placa nunca era encontrada.
    expect(H264).toBe('video/H264;profile-level-id=42e01f;packetization-mode=1')
    const encoding = api({ [H264]: hw, 'video/H264': sw })
    expect((await screenCodecSupport(video, encoding, allCaps)).h264).toBe('hardware')
  })

  it('regressão: RTX 3070 só codifica H.264 na placa do High para cima (42e01f = OpenH264)', async () => {
    const encoding = api({ [H264]: sw, [H264_HIGH_CONTENT_TYPE]: hw })
    expect((await screenCodecSupport(video, encoding, allCaps)).h264).toBe('hardware')
  })

  it('nem Baseline nem High na placa: H.264 no processador', async () => {
    const encoding = api({ [H264]: sw, [H264_HIGH_CONTENT_TYPE]: sw })
    expect((await screenCodecSupport(video, encoding, allCaps)).h264).toBe('software')
  })

  it('o Baseline já vai na placa: nem pergunta o High', async () => {
    const encoding = api({ [H264]: hw, [H264_HIGH_CONTENT_TYPE]: hw })
    await screenCodecSupport(video, encoding, { codecs: [{ mimeType: 'video/H264' }] })
    expect(encoding.encodingInfo).toHaveBeenCalledTimes(1)
  })

  it('powerEfficient falso = processador; não suportado = não codifica', async () => {
    const encoding = api({ 'video/AV1': sw, [H264]: sw })
    expect(await screenCodecSupport(video, encoding, allCaps)).toEqual({
      av1: 'software',
      h265: null,
      h264: 'software',
      vp8: 'software'
    })
  })

  it('codec fora das capacidades de envio do navegador não codifica (nem pergunta)', async () => {
    const encoding = api({ 'video/AV1': hw, 'video/H265': hw, [H264]: hw })
    const caps = { codecs: [{ mimeType: 'video/vp8' }, { mimeType: 'video/h264' }] }
    const support = await screenCodecSupport(video, encoding, caps)
    expect(support).toMatchObject({ av1: null, h265: null, h264: 'hardware' })
    expect(encoding.encodingInfo).toHaveBeenCalledTimes(1)
  })

  it('sem a API ou com erro: o navegador codifica, mas não dá para saber se é na placa', async () => {
    expect(await screenCodecSupport(video, undefined, allCaps)).toMatchObject({
      av1: 'software',
      h265: 'software',
      h264: 'software'
    })
    const broken = {
      encodingInfo: async () => {
        throw new Error('x')
      }
    }
    expect(await screenCodecSupport(video, broken, allCaps)).toMatchObject({ h265: 'software' })
  })

  it('codec que já caiu no processador numa live conta como processador', async () => {
    markSoftwareCodec('h265')
    const encoding = api({ 'video/AV1': hw, 'video/H265': hw, [H264]: hw })
    expect(await screenCodecSupport(video, encoding, allCaps)).toMatchObject({
      av1: 'hardware',
      h265: 'software'
    })
  })
})

describe('av1WithoutLayers (é o L1T3 que barra o AV1 na placa?)', () => {
  const byMode = (l1t3: Info, l1t1: Info) => ({
    encodingInfo: vi.fn(async (config: { video: { scalabilityMode?: string } }) =>
      config.video.scalabilityMode === 'L1T1' ? l1t1 : l1t3
    )
  })
  const support = (av1: 'hardware' | 'software' | null) => ({
    av1,
    h265: null,
    h264: 'software' as const,
    vp8: 'software' as const
  })

  it('AV1 no processador com L1T3: pergunta sem as camadas temporais', async () => {
    expect(await av1WithoutLayers(video, byMode(sw, hw), support('software'))).toBe('hardware')
    expect(await av1WithoutLayers(video, byMode(sw, sw), support('software'))).toBe('software')
  })
  it('AV1 já na placa, sem AV1 ou sem a API: nem pergunta', async () => {
    const probe = byMode(hw, hw)
    expect(await av1WithoutLayers(video, probe, support('hardware'))).toBeUndefined()
    expect(await av1WithoutLayers(video, probe, support(null))).toBeUndefined()
    expect(await av1WithoutLayers(video, undefined, support('software'))).toBeUndefined()
    expect(probe.encodingInfo).not.toHaveBeenCalled()
  })
  it('detectAv1WithoutLayers guarda a resposta por tamanho; limpar a detecção refaz', async () => {
    const probe = byMode(sw, hw)
    vi.stubGlobal('navigator', { mediaCapabilities: probe })
    expect(await detectAv1WithoutLayers(video, support('software'))).toBe('hardware')
    await detectAv1WithoutLayers(video, support('software'))
    expect(probe.encodingInfo).toHaveBeenCalledTimes(1)
    clearScreenCodecCache()
    await detectAv1WithoutLayers(video, support('software'))
    expect(probe.encodingInfo).toHaveBeenCalledTimes(2)
  })
  it('erro na pergunta: sem resposta', async () => {
    const broken = {
      encodingInfo: async () => {
        throw new Error('x')
      }
    }
    expect(await av1WithoutLayers(video, broken, support('software'))).toBeUndefined()
  })
})

describe('needsHighH264', () => {
  it('só quando a placa codifica o High e não o Baseline', async () => {
    expect(await needsHighH264(video, api({ [H264]: sw, [H264_HIGH_CONTENT_TYPE]: hw }))).toBe(true)
    expect(await needsHighH264(video, api({ [H264]: hw, [H264_HIGH_CONTENT_TYPE]: hw }))).toBe(
      false
    )
    expect(await needsHighH264(video, api({ [H264]: sw, [H264_HIGH_CONTENT_TYPE]: sw }))).toBe(
      false
    )
  })

  it('codec que já caiu no processador neste aparelho: segue o padrão', async () => {
    markSoftwareCodec('h264')
    expect(await needsHighH264(video, api({ [H264]: sw, [H264_HIGH_CONTENT_TYPE]: hw }))).toBe(
      false
    )
  })

  it('sem a API ou com erro: segue o padrão', async () => {
    expect(await needsHighH264(video, undefined)).toBe(false)
    const broken = {
      encodingInfo: async () => {
        throw new Error('x')
      }
    }
    expect(await needsHighH264(video, broken)).toBe(false)
  })
})

describe('detectScreenCodecs', () => {
  it('guarda a resposta na sessão por tamanho; marcar um codec refaz a detecção', async () => {
    const encoding = api({ 'video/AV1': hw, 'video/H265': hw, [H264]: hw })
    vi.stubGlobal('navigator', { mediaCapabilities: encoding })
    vi.stubGlobal('RTCRtpSender', { getCapabilities: () => allCaps })
    await detectScreenCodecs(video)
    await detectScreenCodecs(video)
    expect(encoding.encodingInfo).toHaveBeenCalledTimes(3)
    await detectScreenCodecs({ ...video, framerate: 30 })
    expect(encoding.encodingInfo).toHaveBeenCalledTimes(6)
    markSoftwareCodec('av1')
    expect((await detectScreenCodecs(video)).av1).toBe('software')
  })

  it('regressão: quem não abre H.265 não transmite nele (a conexão ficaria com as lives dos outros sem imagem)', async () => {
    vi.stubGlobal('navigator', { mediaCapabilities: api({ 'video/H265': hw, [H264]: hw }) })
    vi.stubGlobal('RTCRtpSender', { getCapabilities: () => allCaps })
    expect((await detectScreenCodecs(video)).h265).toBe('hardware')
    setHevcDropped(true)
    try {
      expect(await detectScreenCodecs(video)).toMatchObject({ h265: null, h264: 'hardware' })
    } finally {
      setHevcDropped(false)
    }
  })

  it('sem RTCRtpSender: só VP8', async () => {
    vi.stubGlobal('RTCRtpSender', undefined)
    vi.stubGlobal('navigator', {})
    expect(await detectScreenCodecs(video)).toEqual({
      av1: null,
      h265: null,
      h264: null,
      vp8: 'software'
    })
  })
})

describe('softwareMarkedCodecs', () => {
  it('os codecs que já caíram no processador neste aparelho', () => {
    expect(softwareMarkedCodecs()).toEqual([])
    markSoftwareCodec('h265')
    expect(softwareMarkedCodecs()).toEqual(['h265'])
  })

  it('regressão: a marca expira em 7 dias (antes valia para sempre)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-02T12:00:00Z'))
    markSoftwareCodec('h264')
    vi.setSystemTime(Date.now() + MARK_TTL_MS - 1000)
    expect(softwareMarkedCodecs()).toEqual(['h264'])
    vi.setSystemTime(Date.now() + 2000)
    expect(softwareMarkedCodecs()).toEqual([])
    vi.useRealTimers()
  })

  it('marca antiga sem data ("1", gravada por versões anteriores) não conta mais', () => {
    localStorage.setItem('salinha:screen-h264-software', '1')
    expect(softwareMarkedCodecs()).toEqual([])
  })
})

describe('marca de "caiu no processador" (regressão: a marca se renovava sozinha)', () => {
  const GPU = 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'
  const BASIC = 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)'

  afterEach(() => vi.useRealTimers())

  it('marca ainda válida não é regravada: a validade conta da primeira queda', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-20T12:00:00Z'))
    markSoftwareCodec('h264', GPU)
    vi.setSystemTime(Date.now() + 3 * 24 * 3600_000)
    markSoftwareCodec('h264', GPU)
    vi.setSystemTime(Date.now() + MARK_TTL_MS - 3 * 24 * 3600_000 + 1000)
    expect(softwareMarkedCodecs(GPU)).toEqual([])
  })

  it('com o driver de vídeo fora do ar (Basic Render Driver) não marca', () => {
    markSoftwareCodec('h264', BASIC)
    expect(softwareMarkedCodecs(BASIC)).toEqual([])
    expect(softwareMarkedCodecs(GPU)).toEqual([])
  })

  it('a marca é da placa: com outra placa (ou outro driver) não vale', () => {
    markSoftwareCodec('h265', GPU)
    expect(softwareMarkedCodecs(GPU)).toEqual(['h265'])
    expect(softwareMarkedCodecs('ANGLE (AMD, AMD Radeon RX 9060 XT)')).toEqual([])
  })

  it('marca do formato anterior (só a data, sem a placa) não vale: podia estar renovada pelo defeito', () => {
    localStorage.setItem('salinha:screen-h264-software', String(Date.now()))
    expect(softwareMarkedCodecs(GPU)).toEqual([])
    expect(softwareMarkedCodecs('')).toEqual([])
  })

  it('a placa marcada pula a pergunta ao Chromium só nela', async () => {
    markSoftwareCodec('h265', GPU)
    const encoding = api({ 'video/H265': hw, [H264]: hw })
    expect((await screenCodecSupport(video, encoding, allCaps, GPU)).h265).toBe('software')
    expect((await screenCodecSupport(video, encoding, allCaps, 'outra')).h265).toBe('hardware')
  })
})
