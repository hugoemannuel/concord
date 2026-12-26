import { describe, expect, it } from 'vitest'
import {
  nativeLiveEnd,
  parseNativeLiveEvent,
  parseNativeLiveQuality,
  parseNativeLiveStart
} from './nativeLive'

describe('parseNativeLiveEvent', () => {
  it('lê os eventos do helper', () => {
    expect(parseNativeLiveEvent('{"event":"capturing","width":2560,"height":1440}')).toEqual({
      event: 'capturing',
      width: 2560,
      height: 1440
    })
    expect(parseNativeLiveEvent('{"event":"published","codec":"h264","audio":true}')).toEqual({
      event: 'published',
      codec: 'h264',
      audio: true
    })
    expect(parseNativeLiveEvent('{"event":"ended","reason":"stopped"}')).toEqual({
      event: 'ended',
      reason: 'stopped'
    })
  })

  it('publicou: até onde vai o codificador que abriu, se o helper disser', () => {
    const max = { width: 1920, height: 1088, fps: 60 }
    const event = { event: 'published', codec: 'h264', audio: false }
    const read = (over: object): unknown =>
      parseNativeLiveEvent(JSON.stringify({ ...event, ...over }))
    expect(read({ max })).toEqual({ ...event, max })
    expect(read({ max: { ...max, fps: 0 } })).toEqual(event)
    expect(read({ max: 'tudo' })).toEqual(event)
  })

  it('publicou: a placa e os codificadores recusados, poucos e curtos', () => {
    const event = { event: 'published', codec: 'h264', audio: false }
    const read = (over: object): unknown =>
      parseNativeLiveEvent(JSON.stringify({ ...event, ...over }))
    const refused = ['NVENC AV1 3840x2160@60 · nenhum quadro']
    expect(read({ gpu: 'RTX 4070', refused })).toEqual({ ...event, gpu: 'RTX 4070', refused })
    expect(read({ gpu: 3, refused: 'x' })).toEqual(event)
    const long = read({ gpu: 'g'.repeat(500), refused: Array(50).fill('r'.repeat(500)) }) as {
      gpu: string
      refused: string[]
    }
    expect([long.gpu.length, long.refused.length, long.refused[0].length]).toEqual([100, 6, 100])
  })

  it('estatísticas: só objetos', () => {
    const line = JSON.stringify({ event: 'stats', stats: [{ type: 'outbound-rtp' }, 3, null] })
    expect(parseNativeLiveEvent(line)).toEqual({
      event: 'stats',
      stats: [{ type: 'outbound-rtp' }]
    })
  })

  it('erro só com código conhecido', () => {
    expect(
      parseNativeLiveEvent('{"event":"error","code":"capture_denied","message":"fechou"}')
    ).toEqual({ event: 'error', code: 'capture_denied', message: 'fechou' })
    expect(parseNativeLiveEvent('{"event":"error","code":"outro","message":"x"}')).toBeNull()
  })

  it('ignora lixo, evento desconhecido e campos faltando', () => {
    expect(parseNativeLiveEvent('[webrtc] log solto')).toBeNull()
    expect(parseNativeLiveEvent('{"event":"explodiu"}')).toBeNull()
    expect(parseNativeLiveEvent('{"event":"capturing","width":"1920"}')).toBeNull()
    expect(parseNativeLiveEvent('[1,2]')).toBeNull()
    expect(parseNativeLiveEvent('{"event":"published"}')).toBeNull()
  })

  it('prévia: só JPEG em base64, com tamanho', () => {
    const preview = { event: 'preview', jpeg: '/9j/4AAQ+w==', width: 640, height: 360 }
    expect(parseNativeLiveEvent(JSON.stringify(preview))).toEqual(preview)
    const with_ = (over: object): string => JSON.stringify({ ...preview, ...over })
    expect(parseNativeLiveEvent(with_({ jpeg: '"><script>' }))).toBeNull()
    expect(parseNativeLiveEvent(with_({ jpeg: 'A'.repeat(2_000_001) }))).toBeNull()
    expect(parseNativeLiveEvent(with_({ width: 0 }))).toBeNull()
  })

  it('janela minimizada ou de volta; captura ou codificador que falhou', () => {
    expect(parseNativeLiveEvent('{"event":"source","minimized":true}')).toEqual({
      event: 'source',
      minimized: true
    })
    expect(parseNativeLiveEvent('{"event":"source"}')).toEqual({
      event: 'source',
      minimized: false
    })
    expect(
      parseNativeLiveEvent('{"event":"error","code":"capture_failed","message":""}')
    ).toMatchObject({ code: 'capture_failed' })
    expect(parseNativeLiveEvent('{"event":"error","code":"encoder_failed","message":"x"}')).toEqual(
      { event: 'error', code: 'encoder_failed', message: 'x' }
    )
  })

  it('capacidades: só codecs conhecidos com tamanho', () => {
    const nvenc = {
      codec: 'h265',
      api: 'nvenc',
      name: 'NVENC',
      hardware: true,
      maxWidth: 8192,
      maxHeight: 8192,
      maxFps: 60
    }
    const line = JSON.stringify({
      event: 'capabilities',
      supported: true,
      encoders: [nvenc, { ...nvenc, codec: 'mpeg2' }, { codec: 'av1', hardware: true }, 7]
    })
    expect(parseNativeLiveEvent(line)).toEqual({
      event: 'capabilities',
      supported: true,
      encoders: [{ codec: 'h265', hardware: true, maxWidth: 8192, maxHeight: 8192, maxFps: 60 }]
    })
    expect(parseNativeLiveEvent('{"event":"capabilities"}')).toEqual({
      event: 'capabilities',
      supported: false,
      encoders: []
    })
  })

  it('ended sem motivo vira unknown; published sem audio é sem som', () => {
    expect(parseNativeLiveEvent('{"event":"ended"}')).toEqual({ event: 'ended', reason: 'unknown' })
    expect(parseNativeLiveEvent('{"event":"published","codec":"h264"}')).toMatchObject({
      audio: false
    })
  })
})

describe('parseNativeLiveStart', () => {
  const quality = { width: 1920, height: 1080, fps: 30, maxBitrate: 4_500_000 }

  it('aceita o pedido do renderer', () => {
    expect(
      parseNativeLiveStart({ url: 'wss://salinha.example', token: 'jwt', quality, simulcast: true })
    ).toEqual({
      url: 'wss://salinha.example',
      token: 'jwt',
      quality,
      simulcast: true,
      audio: false,
      codec: 'auto',
      preview: false,
      resume: false
    })
  })

  it('a fonte, a borda e o processo não vêm do renderer: são descartados', () => {
    const start = parseNativeLiveStart({
      url: 'wss://salinha.example',
      token: 'jwt',
      quality,
      codec: 'h265',
      source: { kind: 'screen', index: 0 },
      border: false,
      appPid: 1
    })
    expect(start).toMatchObject({ codec: 'h265' })
    expect(Object.keys(start ?? {})).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/source|border|appPid/)])
    )
  })

  it('codec desconhecido (VP8 não existe no motor nativo) vira automático', () => {
    expect(parseNativeLiveStart({ url: 'wss://x', token: 'j', quality, codec: 'vp8' })?.codec).toBe(
      'auto'
    )
  })

  it('recusa endereço, token ou degrau inválidos', () => {
    expect(parseNativeLiveStart({ url: 'file:///etc', token: 'jwt', quality })).toBeNull()
    expect(parseNativeLiveStart({ url: 'https://x', token: 'jwt', quality })).toBeNull()
    expect(parseNativeLiveStart({ url: 'wss://x', token: '', quality })).toBeNull()
    expect(
      parseNativeLiveStart({ url: 'wss://x', token: 'jwt', quality: { ...quality, fps: 120 } })
    ).toBeNull()
    expect(parseNativeLiveStart(null)).toBeNull()
  })
})

describe('parseNativeLiveQuality', () => {
  it('só inteiros no intervalo', () => {
    expect(parseNativeLiveQuality({ width: 1280, height: 720, fps: 60, maxBitrate: 1 })).toEqual({
      width: 1280,
      height: 720,
      fps: 60,
      maxBitrate: 1
    })
    expect(
      parseNativeLiveQuality({ width: 1280.5, height: 720, fps: 30, maxBitrate: 1 })
    ).toBeNull()
    expect(parseNativeLiveQuality({ width: 1280, height: 1, fps: 30, maxBitrate: 1 })).toBeNull()
    expect(parseNativeLiveQuality({ width: 1280, height: 720, fps: 0, maxBitrate: 1 })).toBeNull()
    expect(parseNativeLiveQuality({ width: 1280, height: 720, fps: 30, maxBitrate: 0 })).toBeNull()
    expect(parseNativeLiveQuality('1080p')).toBeNull()
  })
})

describe('nativeLiveEnd', () => {
  it('parou de propósito, a sala caiu ou o motor falhou', () => {
    expect(['stopped', 'capture_ended', 'removed'].map(nativeLiveEnd)).toEqual([
      'clean',
      'clean',
      'clean'
    ])
    expect(nativeLiveEnd('disconnected')).toBe('dropped')
    expect(['helper_exit', 'publish_failed', 'timeout'].map(nativeLiveEnd)).toEqual([
      'failed',
      'failed',
      'failed'
    ])
  })
})
