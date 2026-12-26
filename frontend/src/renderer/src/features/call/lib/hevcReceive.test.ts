import { afterEach, describe, expect, it, vi } from 'vitest'
import { receivesHevc, setHevcDropped, withoutHevc } from './hevcReceive'

const H265 = { mimeType: 'video/H265' }
const H264 = { mimeType: 'video/H264' }
const receiver = (codecs: { mimeType: string }[]): void =>
  void vi.stubGlobal('RTCRtpReceiver', { getCapabilities: () => ({ codecs }) })

afterEach(() => {
  setHevcDropped(false)
  vi.unstubAllGlobals()
})

describe('receivesHevc', () => {
  it('segue o que o navegador anuncia para receber (a marca de 3 dias tira o H.265 dali)', () => {
    receiver([H264, H265])
    expect(receivesHevc()).toBe(true)
    receiver([H264])
    expect(receivesHevc()).toBe(false)
  })

  it('desistiu do H.265 nesta sessão: não recebe mais, mesmo anunciado', () => {
    receiver([H264, H265])
    setHevcDropped(true)
    expect(receivesHevc()).toBe(false)
  })

  it('sem como perguntar: não muda nada', () => {
    vi.stubGlobal('RTCRtpReceiver', undefined)
    expect(receivesHevc()).toBe(true)
  })
})

describe('withoutHevc', () => {
  it('tira só o H.265', () => {
    expect(withoutHevc([H265, H264])).toEqual([H264])
  })
})
