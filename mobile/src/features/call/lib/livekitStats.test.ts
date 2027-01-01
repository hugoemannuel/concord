import type { Room } from 'livekit-client'
import { createLiveKitStats as create } from './livekitStats'
import type { ScreenQuality } from './screenQuality'

jest.mock('livekit-client', () => ({ Track: { Source: { ScreenShare: 'screen_share', Microphone: 'microphone' } } }))
jest.mock('@livekit/react-native', () => ({ AudioSession: { getAudioOutputs: jest.fn().mockResolvedValue(['speaker', 'bluetooth']) } }))

const createLiveKitStats = (r: Room, quality: ScreenQuality = { resolution: '1080p', frameRate: 30 }) => create(r, () => quality)

const stats = (id: string) => new Map([[id, { type: 'outbound-rtp' }]])

function room(opts: { local?: object; remote?: object; remoteIdentity?: string }): Room {
  const remote = new Map(opts.remote ? [['tela', { source: 'screen_share', ...opts.remote }]] : [])
  return {
    localParticipant: { getTrackPublication: (source: string) => (source === 'screen_share' ? opts.local : undefined) },
    remoteParticipants: new Map([['bia', { identity: opts.remoteIdentity ?? 'bia', trackPublications: remote, getTrackPublication: () => undefined }]])
  } as unknown as Room
}

describe('createLiveKitStats', () => {
  // Regressão: o alvo gravado era 15 fps (o padrão do SDK) em 100% das transmissões do Android.
  it('a minha tela: o relatório e a qualidade escolhida, não a padrão do SDK', async () => {
    const videoTrack = { getRTCStatsReport: async () => stats('o'), publishOptions: { screenShareEncoding: { maxFramerate: 15 } } }
    const input = await createLiveKitStats(room({ local: { videoTrack } })).readScreen('eu', true)
    expect(input).toMatchObject({ streamState: 'active', requestedFps: 30, requestedHeight: 1080 })
    expect(await createLiveKitStats(room({ local: { videoTrack } }), { resolution: 'source', frameRate: 15 }).readScreen('eu', true)).toMatchObject({ requestedFps: 15, requestedHeight: null })
    expect(input?.report.get('o')).toEqual({ type: 'outbound-rtp' })
  })

  it('sem tela publicada: null; leitura que falha vira relatório vazio', async () => {
    expect(await createLiveKitStats(room({})).readScreen('eu', true)).toBeNull()
    const videoTrack = { getRTCStatsReport: async () => Promise.reject(new Error('fechou')) }
    const input = await createLiveKitStats(room({ local: { videoTrack } })).readScreen('eu', true)
    expect(input?.report.get('o')).toBeUndefined()
  })

  it('a tela de outra pessoa: o relatório e se o servidor pausou', async () => {
    const track = { getRTCStatsReport: async () => stats('i'), streamState: 'paused' }
    const reader = createLiveKitStats(room({ remote: { track } }))
    expect(await reader.readScreen('bia', false)).toMatchObject({ streamState: 'paused', requestedFps: null })
    expect(await reader.readScreen('caio', false)).toBeNull()
    expect(await createLiveKitStats(room({ remote: {} })).readScreen('bia', false)).toBeNull()
  })

  it('a tela que a pessoa publica pela segunda conexão também é dela', async () => {
    const track = { getRTCStatsReport: async () => stats('i'), streamState: 'active' }
    const reader = createLiveKitStats(room({ remote: { track }, remoteIdentity: 'bia:screen' }))
    expect(await reader.readScreen('bia', false)).toMatchObject({ streamState: 'active' })
  })

  it('as saídas de áudio do aparelho e a voz (sem microfone: null)', async () => {
    const reader = createLiveKitStats(room({}))
    expect(await reader.readAudioOutputs()).toEqual(['speaker', 'bluetooth'])
    expect(await reader.readCall()).toBeNull()
  })
})
