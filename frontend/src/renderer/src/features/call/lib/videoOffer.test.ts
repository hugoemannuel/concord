import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { hevcOfferRefused, setHevcDropped, setHevcOfferRefused } from './hevcReceive'
import { requireHighH264 } from './screenH264Profile'
import { installVideoOffer } from './videoOffer'

const codec = (mimeType: string, sdpFmtpLine?: string): RTCRtpCodec =>
  ({ mimeType, clockRate: 90000, sdpFmtpLine }) as RTCRtpCodec

const HIGH = codec('video/H264', 'level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=640032')
const HIGH_MODE0 = codec('video/H264', 'packetization-mode=0;profile-level-id=64001f')
const BASELINE = codec('video/H264', 'packetization-mode=1;profile-level-id=42e01f')
const MAIN = codec('video/H264', 'packetization-mode=1;profile-level-id=4d001f')
const H265 = codec('video/H265', 'level-id=123')
const RTX = codec('video/rtx', 'apt=96')
const CAPS = [BASELINE, MAIN, HIGH_MODE0, HIGH, H265, RTX]

function fakePeerConnection(): {
  proto: RTCPeerConnection
  transceiver: { setCodecPreferences: Mock }
  original: Mock
} {
  const transceiver = { setCodecPreferences: vi.fn() }
  const original = vi.fn(() => transceiver)
  const proto = { addTransceiver: original } as unknown as RTCPeerConnection
  installVideoOffer(proto)
  return { proto, transceiver, original }
}

const screenTrack = {
  kind: 'video',
  getSettings: () => ({ displaySurface: 'window' })
} as unknown as MediaStreamTrack
const cameraTrack = { kind: 'video', getSettings: () => ({}) } as unknown as MediaStreamTrack
const screenAudio = {
  kind: 'audio',
  getSettings: () => ({ displaySurface: 'window' })
} as unknown as MediaStreamTrack

beforeEach(() => {
  vi.stubGlobal('RTCRtpSender', { getCapabilities: () => ({ codecs: CAPS, headerExtensions: [] }) })
  requireHighH264(true)
})
afterEach(() => {
  requireHighH264(false)
  setHevcDropped(false)
  setHevcOfferRefused(false)
  vi.unstubAllGlobals()
})

describe('installVideoOffer', () => {
  it('a tela oferece o H.264 só no High desde a negociação (trocar depois deixa a imagem preta)', () => {
    const { proto, transceiver, original } = fakePeerConnection()
    const init = { direction: 'sendonly' } as RTCRtpTransceiverInit
    expect(proto.addTransceiver(screenTrack, init)).toBe(transceiver)
    expect(original).toHaveBeenCalledWith(screenTrack, init)
    expect(transceiver.setCodecPreferences).toHaveBeenCalledWith([HIGH, H265, RTX])
  })

  it('câmera, som da tela e pedido só pelo tipo não mudam', () => {
    const { proto, transceiver } = fakePeerConnection()
    proto.addTransceiver(cameraTrack)
    proto.addTransceiver(screenAudio)
    proto.addTransceiver('video')
    expect(transceiver.setCodecPreferences).not.toHaveBeenCalled()
  })

  it('placa que já codifica o Baseline (ou sem placa): segue o padrão', () => {
    const { proto, transceiver } = fakePeerConnection()
    requireHighH264(false)
    proto.addTransceiver(screenTrack)
    expect(transceiver.setCodecPreferences).not.toHaveBeenCalled()
  })

  it('o navegador recusar as preferências não derruba a publicação', () => {
    const { proto, transceiver } = fakePeerConnection()
    transceiver.setCodecPreferences.mockImplementation(() => {
      throw new Error('InvalidModificationError')
    })
    expect(proto.addTransceiver(screenTrack)).toBe(transceiver)
    // Aqui o H.265 abre: a recusa foi só do H.264 High.
    expect(hevcOfferRefused()).toBe(false)
  })

  it('regressão: o navegador recusou tirar o H.265 da oferta: fica anotado para a telemetria', () => {
    const { proto, transceiver } = fakePeerConnection()
    setHevcDropped(true)
    transceiver.setCodecPreferences.mockImplementation(() => {
      throw new Error('InvalidModificationError')
    })
    expect(proto.addTransceiver(cameraTrack)).toBe(transceiver)
    expect(hevcOfferRefused()).toBe(true)
  })

  it('regressão (Firefox): lista sem H.265 não tem o que tirar, e a preferência nem é pedida', () => {
    const { proto, transceiver } = fakePeerConnection()
    requireHighH264(false)
    const noHevc = { getCapabilities: () => ({ codecs: [BASELINE, HIGH, RTX] }) }
    vi.stubGlobal('RTCRtpSender', noHevc)
    vi.stubGlobal('RTCRtpReceiver', noHevc)
    proto.addTransceiver(cameraTrack, { direction: 'sendonly' })
    proto.addTransceiver('video', { direction: 'recvonly' })
    expect(transceiver.setCodecPreferences).not.toHaveBeenCalled()
  })

  it('regressão: não abro H.265 → a câmera que envio também não o anuncia (o servidor mandaria a live nele)', () => {
    const { proto, transceiver } = fakePeerConnection()
    requireHighH264(false)
    vi.stubGlobal('RTCRtpReceiver', { getCapabilities: () => ({ codecs: [BASELINE, HIGH, RTX] }) })
    proto.addTransceiver(cameraTrack, { direction: 'sendonly' })
    expect(transceiver.setCodecPreferences).toHaveBeenCalledWith([BASELINE, MAIN, HIGH_MODE0, HIGH, RTX])
  })

  it('não abro H.265 → a tela que envio fica no High e sem ele', () => {
    const { proto, transceiver } = fakePeerConnection()
    vi.stubGlobal('RTCRtpReceiver', { getCapabilities: () => ({ codecs: [BASELINE, HIGH, RTX] }) })
    proto.addTransceiver(screenTrack, { direction: 'sendonly' })
    expect(transceiver.setCodecPreferences).toHaveBeenCalledWith([HIGH, RTX])
  })

  it('o H.265 falhou nesta sessão: some também do que só recebe', () => {
    const { proto, transceiver } = fakePeerConnection()
    vi.stubGlobal('RTCRtpReceiver', { getCapabilities: () => ({ codecs: [H265, HIGH, RTX] }) })
    setHevcDropped(true)
    proto.addTransceiver('video', { direction: 'recvonly' })
    expect(transceiver.setCodecPreferences).toHaveBeenCalledWith([HIGH, RTX])
  })

  it('som nunca muda, mesmo sem H.265', () => {
    const { proto, transceiver } = fakePeerConnection()
    setHevcDropped(true)
    proto.addTransceiver('audio')
    proto.addTransceiver(screenAudio)
    expect(transceiver.setCodecPreferences).not.toHaveBeenCalled()
  })

  it('instalar duas vezes não empilha o desvio', () => {
    const { proto, transceiver } = fakePeerConnection()
    installVideoOffer(proto)
    proto.addTransceiver(screenTrack)
    expect(transceiver.setCodecPreferences).toHaveBeenCalledTimes(1)
  })
})
