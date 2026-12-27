import { vi, type Mock } from 'vitest'
import { createBackgroundPipeline } from '../lib/backgroundPipeline'
import type { CallMedia } from '../lib/livekit'
import { getCameraStream } from '../lib/rtc'
import type { CallState } from './callStore'
import { createCamera } from './cameraSession'
import { useVideoModalStore } from './videoModalStore'
import { useVideoSettingsStore } from './videoSettingsStore'

// Dublês dos testes da câmera. Cada arquivo de teste troca `../lib/rtc` e
// `../lib/backgroundPipeline` por mocks antes de usar estes.

export interface FakePipeline {
  stream: MediaStream
  setSource: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  detach: ReturnType<typeof vi.fn>
  onError?: (e: 'segmenter') => void
}

export const openCamera = vi.mocked(getCameraStream)
export const createPipeline = vi.mocked(createBackgroundPipeline)
/** Os pipelines criados neste teste. */
export const pipelines: FakePipeline[] = []
/** Desliga a câmera do teste anterior das configurações de vídeo. */
let unfollow = (): void => {}

export function fakeStream(): MediaStream {
  const track = {
    readyState: 'live',
    stop: () => (track.readyState = 'ended'),
    addEventListener: vi.fn()
  }
  return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
}

export const allStopped = (stream: MediaStream): boolean =>
  stream.getTracks().every((track) => track.readyState === 'ended')

export const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/** A câmera com um estado de chamada e uma sala falsos. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
export function setup() {
  let state = {
    type: 'channel',
    status: 'active',
    callId: 'c1',
    canStream: true,
    localCameraStream: null
  } as CallState
  const call = (): Mock<(stream: MediaStream) => Promise<void>> => vi.fn(async () => {})
  const media = { publishCamera: call(), replaceCamera: call(), unpublish: call() }
  const camera = createCamera({
    get: () => state,
    set: (update) => (state = { ...state, ...update }),
    media: () => media as unknown as CallMedia,
    busy: () => false
  })
  unfollow = useVideoSettingsStore.subscribe(camera.followBackground)
  return {
    camera,
    media,
    shown: () => state.localCameraStream,
    /** A chamada acabou: o que o callStore faz com a câmera. */
    leave: () => {
      camera.release()
      state = { ...state, status: 'idle', callId: null, localCameraStream: null }
    },
    on: async (raw = fakeStream()): Promise<MediaStream> => {
      openCamera.mockResolvedValue(raw)
      await camera.toggle()
      return raw
    }
  }
}

export const blur = (): void =>
  useVideoSettingsStore.getState().setBackground({ mode: 'blur', image: null })
export const noBackground = (): void =>
  useVideoSettingsStore.getState().setBackground({ mode: 'none', image: null })

/** Tudo como no começo: rode antes de cada teste. */
export function resetCamera(): void {
  unfollow()
  vi.clearAllMocks()
  useVideoSettingsStore.setState({
    cameraId: '',
    alwaysPreview: false,
    background: { mode: 'none', image: null },
    customs: []
  })
  useVideoModalStore.getState().close()
  pipelines.length = 0
  createPipeline.mockImplementation((raw, _effect, _env, onError) => {
    const pipeline: FakePipeline = {
      stream: fakeStream(),
      setSource: vi.fn(),
      destroy: vi.fn(),
      detach: vi.fn(() => raw),
      onError
    }
    pipelines.push(pipeline)
    return pipeline as unknown as ReturnType<typeof createBackgroundPipeline>
  })
}
