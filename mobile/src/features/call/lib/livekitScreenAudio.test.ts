import { openScreenAudio } from './livekitScreenAudio'

const mockNative = { start: jest.fn(), stop: jest.fn(), useScreenFactory: jest.fn() }
let mockModule: typeof mockNative | null = mockNative
const mockRelease = jest.fn()
const mockRoom = {
  connect: jest.fn(),
  disconnect: jest.fn(),
  localParticipant: { publishTrack: jest.fn() },
  handlers: {} as Record<string, () => void>,
  on(event: string, handler: () => void) {
    this.handlers[event] = handler
  }
}

jest.mock('expo', () => ({ requireOptionalNativeModule: () => mockModule }))
jest.mock('@livekit/react-native-webrtc', () => ({
  MediaStreamTrack: class {
    id: string
    constructor(info: { id: string }) {
      this.id = info.id
    }
    release = () => mockRelease(this.id)
  }
}))
jest.mock('livekit-client', () => ({
  Room: jest.fn(() => mockRoom),
  RoomEvent: { Disconnected: 'disconnected' },
  AudioPresets: { musicHighQualityStereo: { maxBitrate: 128000 } },
  Track: { Source: { ScreenShareAudio: 'screen_share_audio' } }
}))
jest.mock('./screenPeerRouting', () => ({ routeScreenPeers: jest.fn(), SCREEN_RTC_CONFIG: { marca: true } }))

const INPUT = { url: 'wss://sala', token: 'jwt', videoTrackId: 'video-1' }

describe('conexão do som da minha tela', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockModule = mockNative
    mockNative.start.mockResolvedValue('som-1')
    mockRoom.connect.mockResolvedValue(undefined)
    mockRoom.disconnect.mockResolvedValue(undefined)
    mockRoom.localParticipant.publishTrack.mockResolvedValue(undefined)
  })

  it('captura com a permissão da tela e publica como som da transmissão, sem baixar nada da sala', async () => {
    await expect(openScreenAudio(INPUT)).resolves.not.toBeNull()
    expect(mockNative.start).toHaveBeenCalledWith('video-1')
    expect(mockRoom.connect).toHaveBeenCalledWith('wss://sala', 'jwt', { autoSubscribe: false, rtcConfig: { marca: true } })
    expect(mockRoom.localParticipant.publishTrack).toHaveBeenCalledWith(expect.objectContaining({ id: 'som-1' }), expect.objectContaining({ source: 'screen_share_audio', forceStereo: true, dtx: false }))
  })

  it('APK sem o módulo, ou aparelho que não deixa capturar: null, sem abrir conexão', async () => {
    mockNative.start.mockResolvedValueOnce(null)
    await expect(openScreenAudio(INPUT)).resolves.toBeNull()
    mockModule = null
    await expect(openScreenAudio(INPUT)).resolves.toBeNull()
    expect(mockRoom.connect).not.toHaveBeenCalled()
  })

  it('fechar para a captura, sai da sala e libera a faixa, uma vez só', async () => {
    const link = await openScreenAudio(INPUT)
    await link?.close()
    await link?.close()
    expect(mockNative.stop).toHaveBeenCalledTimes(1)
    expect(mockRoom.disconnect).toHaveBeenCalledTimes(1)
    expect(mockRelease).toHaveBeenCalledWith('som-1')
  })

  it('falhou ao conectar ou publicar: não deixa a captura ligada', async () => {
    mockRoom.localParticipant.publishTrack.mockRejectedValueOnce(new Error('recusado'))
    await expect(openScreenAudio(INPUT)).rejects.toThrow('recusado')
    expect(mockNative.stop).toHaveBeenCalledTimes(1)
    expect(mockRelease).toHaveBeenCalledWith('som-1')
  })

  it('o servidor tirou a conexão da sala: para de capturar', async () => {
    await openScreenAudio(INPUT)
    mockRoom.handlers.disconnected()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mockNative.stop).toHaveBeenCalledTimes(1)
    expect(mockRelease).toHaveBeenCalledWith('som-1')
  })
})
