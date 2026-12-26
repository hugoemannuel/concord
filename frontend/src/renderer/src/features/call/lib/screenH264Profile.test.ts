import { describe, expect, it } from 'vitest'
import { H264_HIGH_CONTENT_TYPE, keepHighH264 } from './screenH264Profile'

const codec = (mimeType: string, sdpFmtpLine?: string): RTCRtpCodec =>
  ({ mimeType, clockRate: 90000, sdpFmtpLine }) as RTCRtpCodec

const HIGH = codec('video/H264', 'level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=640032')
const HIGH_MODE0 = codec('video/H264', 'packetization-mode=0;profile-level-id=64001f')
const BASELINE = codec('video/H264', 'packetization-mode=1;profile-level-id=42e01f')
const MAIN = codec('video/H264', 'packetization-mode=1;profile-level-id=4d001f')
const H265 = codec('video/H265', 'level-id=123')
const RTX = codec('video/rtx', 'apt=96')
const CAPS = [BASELINE, MAIN, HIGH_MODE0, HIGH, H265, RTX]

describe('keepHighH264', () => {
  it('regressão: o H.264 da tela só no High (o Constrained Baseline vai para o processador)', () => {
    expect(keepHighH264(CAPS)).toEqual([HIGH, H265, RTX])
  })

  it('sem High no navegador: não mexe (senão a live ficaria sem H.264)', () => {
    expect(keepHighH264([BASELINE, H265])).toEqual([BASELINE, H265])
  })
})

describe('H264_HIGH_CONTENT_TYPE', () => {
  it('pergunta o perfil que o LiveKit aceita, como o WebRTC publica', () => {
    expect(H264_HIGH_CONTENT_TYPE).toBe('video/H264;profile-level-id=64001f;packetization-mode=1')
  })
})
