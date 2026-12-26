import { beforeEach, describe, expect, it, vi } from 'vitest'

// Quem para a tela, a câmera e o microfone é o app. O SDK para as tracks publicadas quando a
// sala cai ou o servidor despublica, e a conexão seguinte publicaria uma track morta.

const sdk = vi.hoisted(() => ({
  options: [] as Array<{ stopLocalTrackOnUnpublish?: boolean }>,
  disconnect: vi.fn(async () => {}),
  permissions: undefined as { canPublishSources: number[] } | undefined,
  listeners: new Map<string, (...args: unknown[]) => void>()
}))

vi.mock('livekit-client', () => ({
  Room: class {
    state = 'connected'
    remoteParticipants = new Map()
    localParticipant = {
      get permissions() {
        return sdk.permissions
      },
      publishTrack: async () => ({ mute: async () => {} }),
      getTrackPublication: () => undefined
    }
    disconnect = sdk.disconnect
    constructor(options: object) {
      sdk.options.push(options)
    }
    connect = async (): Promise<void> => {}
    registerRpcMethod = vi.fn()
    on(event: string, listener: () => void): this {
      sdk.listeners.set(event, listener)
      return this
    }
  },
  RoomEvent: new Proxy({}, { get: (_, key) => key }),
  ConnectionState: { Connected: 'connected' },
  DisconnectReason: {},
  AudioPresets: { musicHighQualityStereo: {} },
  BackupCodecPolicy: {},
  Track: { Source: { Microphone: 'microphone', Camera: 'camera', ScreenShare: 'screen_share' } },
  VideoPreset: class {},
  VideoQuality: {},
  ScreenSharePresets: {},
  RpcError: class extends Error {}
}))

import { CallMedia } from './livekit'

const copy = { stop: vi.fn() }
const mic = { stop: vi.fn(), clone: () => copy } as unknown as MediaStreamTrack

async function connected(): Promise<CallMedia> {
  const media = new CallMedia({
    onRemoteMedia: () => {},
    onReconnecting: () => {},
    onReconnected: () => {},
    onConnectionLost: () => {},
    onActiveSpeakers: () => {}
  })
  await media.connect('ws://sala', 'token', mic, false)
  return media
}

beforeEach(() => {
  vi.clearAllMocks()
  sdk.permissions = undefined
})

describe('CallMedia — as tracks são do app', () => {
  // Regressão: depois de "Tentar de novo" a live voltava parada, com a tela dizendo que transmitia.
  it('a sala não para a tela nem a câmera ao cair ou ao desconectar', async () => {
    const media = await connected()
    expect(sdk.options.at(-1)).toMatchObject({ stopLocalTrackOnUnpublish: false })
    media.disconnect()
    expect(sdk.disconnect).toHaveBeenCalledWith(false)
  })

  it('ao desconectar solta só a cópia do microfone', async () => {
    const media = await connected()
    media.disconnect()
    expect(copy.stop).toHaveBeenCalledTimes(1)
    expect(mic.stop).not.toHaveBeenCalled()
  })

  it('perder a permissão de falar solta a cópia do microfone', async () => {
    await connected()
    sdk.permissions = { canPublishSources: [3, 4] }
    sdk.listeners.get('ParticipantPermissionsChanged')?.()
    expect(copy.stop).toHaveBeenCalledTimes(1)
    expect(mic.stop).not.toHaveBeenCalled()
  })
})
