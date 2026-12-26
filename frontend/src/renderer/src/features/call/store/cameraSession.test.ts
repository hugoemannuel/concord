import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { CallMedia } from '../lib/livekit'

// A minha câmera com um estado de chamada falso; a ligação com a chamada de verdade
// (permissões, sair, conectar) fica nos testes do callStore.

const rtc = vi.hoisted(() => ({ getCameraStream: vi.fn() }))
vi.mock('../lib/rtc', () => rtc)
const bgPipeline = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('../lib/backgroundPipeline', () => ({ createBackgroundPipeline: bgPipeline.create }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: vi.fn() } }))

import { showToast } from '../../../shared/store/toastStore'
import type { CallState } from './callStore'
import { createCamera } from './cameraSession'
import { useVideoModalStore } from './videoModalStore'
import { useVideoSettingsStore } from './videoSettingsStore'

interface FakePipeline {
  stream: MediaStream
  setSource: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  detach: ReturnType<typeof vi.fn>
  onError?: (e: 'segmenter') => void
}
let pipelines: FakePipeline[]
/** Desliga a câmera do teste anterior das configurações de vídeo. */
let unfollow = (): void => {}

function fakeStream(): MediaStream {
  const track = {
    readyState: 'live',
    stop: () => (track.readyState = 'ended'),
    addEventListener: vi.fn()
  }
  return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
}

const allStopped = (stream: MediaStream): boolean =>
  stream.getTracks().every((track) => track.readyState === 'ended')

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup() {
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
      rtc.getCameraStream.mockResolvedValue(raw)
      await camera.toggle()
      return raw
    }
  }
}

const blur = (): void =>
  useVideoSettingsStore.getState().setBackground({ mode: 'blur', image: null })
const noBackground = (): void =>
  useVideoSettingsStore.getState().setBackground({ mode: 'none', image: null })

beforeEach(() => {
  unfollow()
  vi.clearAllMocks()
  useVideoSettingsStore.setState({
    cameraId: '',
    alwaysPreview: false,
    background: { mode: 'none', image: null },
    customs: []
  })
  useVideoModalStore.getState().close()
  pipelines = []
  bgPipeline.create.mockImplementation(
    (raw: MediaStream, _effect: unknown, _env: unknown, onError?: FakePipeline['onError']) => {
      const pipeline: FakePipeline = {
        stream: fakeStream(),
        setSource: vi.fn(),
        destroy: vi.fn(),
        detach: vi.fn(() => raw),
        onError
      }
      pipelines.push(pipeline)
      return pipeline
    }
  )
})

describe('ligar e desligar', () => {
  it('sem fundo: publica a câmera crua e não cria pipeline', async () => {
    const { media, shown, on } = setup()
    const raw = await on()
    expect(bgPipeline.create).not.toHaveBeenCalled()
    expect(shown()).toBe(raw)
    expect(media.publishCamera).toHaveBeenCalledWith(raw)
  })

  it('abre a câmera escolhida nas configurações', async () => {
    useVideoSettingsStore.getState().setCameraId('cam-2')
    await setup().on()
    expect(rtc.getCameraStream).toHaveBeenCalledWith('cam-2')
  })

  it('desliga a câmera que chegou depois de a chamada acabar', async () => {
    const { camera, shown, leave } = setup()
    const opening = Promise.withResolvers<MediaStream>()
    rtc.getCameraStream.mockReturnValue(opening.promise)
    const turningOn = camera.toggle()
    leave()
    const stream = fakeStream()
    opening.resolve(stream)
    await turningOn
    expect(shown()).toBeNull()
    expect(allStopped(stream)).toBe(true)
  })

  it('não deu para publicar: avisa e desliga', async () => {
    const { media, shown, on } = setup()
    media.publishCamera.mockRejectedValueOnce(new Error('sem rota'))
    const raw = await on()
    await flush()
    expect(showToast.error).toHaveBeenCalledWith('Não foi possível transmitir a câmera.')
    expect(shown()).toBeNull()
    expect(allStopped(raw)).toBe(true)
  })

  it('"sempre ver prévia" abre a prévia em vez de ligar a câmera', async () => {
    useVideoSettingsStore.getState().setAlwaysPreview(true)
    const { camera, shown, on } = setup()
    await on()
    expect(useVideoModalStore.getState().mode).toBe('preview')
    expect(rtc.getCameraStream).not.toHaveBeenCalled()
    await camera.toggle({ skipPreview: true })
    expect(rtc.getCameraStream).toHaveBeenCalledTimes(1)
    expect(shown()).not.toBeNull()
  })

  it('"sempre ver prévia" não atrapalha desligar a câmera', async () => {
    const { camera, shown, on } = setup()
    await on()
    useVideoSettingsStore.getState().setAlwaysPreview(true)
    await camera.toggle()
    expect(shown()).toBeNull()
    expect(useVideoModalStore.getState().mode).toBeNull()
  })
})

describe('enquanto publica', () => {
  /** A câmera ligada com a publicação ainda em andamento. */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
  async function publishing() {
    const call = setup()
    const sent = Promise.withResolvers<void>()
    call.media.publishCamera.mockReturnValueOnce(sent.promise)
    const raw = fakeStream()
    const done = call.on(raw)
    await flush()
    return { ...call, raw, sent, done }
  }

  it('regressão: desligar antes de terminar tira a câmera da sala quando ela chega lá', async () => {
    const { camera, media, raw, sent, done } = await publishing()
    await camera.toggle()
    media.unpublish.mockClear() // esse ainda não a encontrava na sala
    sent.resolve()
    await done
    expect(media.unpublish.mock.calls).toEqual([[raw]])
  })

  it('regressão: vale também para a câmera ligada antes de a sala conectar', async () => {
    const { camera, media, on } = setup()
    const raw = await on()
    const sent = Promise.withResolvers<void>()
    media.publishCamera.mockReturnValueOnce(sent.promise)
    const connecting = camera.publishPending(media as unknown as CallMedia)
    await camera.toggle()
    media.unpublish.mockClear()
    sent.resolve()
    await connecting
    expect(media.unpublish.mock.calls).toEqual([[raw]])
  })

  it('regressão: desligar e ligar de novo tira só a primeira', async () => {
    const { camera, media, shown, raw, sent, done, on } = await publishing()
    await camera.toggle()
    const again = await on()
    media.unpublish.mockClear()
    sent.resolve()
    await done
    expect(media.unpublish.mock.calls).toEqual([[raw]])
    expect(shown()).toBe(again)
  })

  it('trocar de câmera ou de fundo não é desligar: ela segue na sala', async () => {
    const { camera, media, shown, sent, done } = await publishing()
    rtc.getCameraStream.mockResolvedValue(fakeStream())
    await camera.setDevice('cam-2')
    blur()
    sent.resolve()
    await done
    await flush()
    expect(shown()).toBe(pipelines[0].stream)
    expect(media.unpublish).not.toHaveBeenCalled()
  })

  it('regressão: o fundo ligado enquanto a sala publica a câmera espera para entrar nela', async () => {
    const { camera, media, on } = setup()
    await on()
    const sent = Promise.withResolvers<void>()
    media.publishCamera.mockReturnValueOnce(sent.promise)
    const connecting = camera.publishPending(media as unknown as CallMedia)
    blur()
    await flush()
    expect(media.replaceCamera).not.toHaveBeenCalled() // não acharia a track
    sent.resolve()
    await connecting
    await flush()
    expect(media.replaceCamera).toHaveBeenCalledWith(pipelines[0].stream)
  })

  it('desliguei e ela nem foi publicada: sem aviso', async () => {
    const { camera, sent, done } = await publishing()
    await camera.toggle()
    sent.reject(new Error('sem rota'))
    await done
    expect(showToast.error).not.toHaveBeenCalled()
  })
})

describe('fundo de vídeo', () => {
  it('com fundo: prévia e sala recebem o stream processado', async () => {
    blur()
    const { media, shown, on } = setup()
    const raw = await on()
    expect(bgPipeline.create).toHaveBeenCalledWith(
      raw,
      expect.any(Function),
      undefined,
      expect.any(Function)
    )
    expect(shown()).toBe(pipelines[0].stream)
    expect(media.publishCamera).toHaveBeenCalledWith(pipelines[0].stream)
  })

  it('imagem escolhida que sumiu não liga o pipeline', async () => {
    useVideoSettingsStore.setState({
      background: { mode: 'image', image: { kind: 'custom', id: 'x' } }
    })
    await setup().on()
    expect(bgPipeline.create).not.toHaveBeenCalled()
  })

  it('o efeito enxerga o fundo escolhido a cada quadro', async () => {
    blur()
    await setup().on()
    const getEffect = bgPipeline.create.mock.calls[0][1] as () => object
    expect(getEffect()).toEqual({ mode: 'blur', image: null, blob: null })
    const id = useVideoSettingsStore.getState().addCustom('data:image/jpeg;base64,AAA')
    expect(id).toBeTruthy()
    expect(getEffect()).toEqual({ mode: 'image', image: 'data:image/jpeg;base64,AAA', blob: null })
  })

  it('desligar a câmera encerra o pipeline', async () => {
    blur()
    const { camera, shown, on } = setup()
    await on()
    await camera.toggle()
    await flush()
    expect(shown()).toBeNull()
    expect(pipelines[0].destroy).toHaveBeenCalledTimes(1)
  })

  it('regressão: com a sala travada, desligar apaga a câmera na hora', async () => {
    blur()
    const { camera, media, on } = setup()
    await on()
    media.unpublish.mockReturnValueOnce(new Promise(() => {})) // a negociação não termina
    void camera.toggle()
    expect(media.unpublish).toHaveBeenCalledWith(pipelines[0].stream)
    expect(pipelines[0].destroy).toHaveBeenCalledTimes(1)
  })

  it('encerrar a chamada encerra o pipeline', async () => {
    blur()
    const { leave, on } = setup()
    await on()
    leave()
    expect(pipelines[0].destroy).toHaveBeenCalledTimes(1)
  })

  it('pipeline que não monta cai para a câmera crua, com aviso, e não insiste', async () => {
    blur()
    const { camera, media, shown, on } = setup()
    bgPipeline.create.mockImplementation(() => {
      throw new Error('sem canvas')
    })
    const raw = await on()
    expect(shown()).toBe(raw)
    expect(media.publishCamera).toHaveBeenCalledWith(raw)
    expect(showToast.error).toHaveBeenCalledWith(expect.stringMatching(/fundo/))
    await camera.toggle()
    await on()
    expect(bgPipeline.create).toHaveBeenCalledTimes(1)
    // escolher outro fundo volta a tentar
    noBackground()
    blur()
    await camera.toggle()
    await on()
    expect(bgPipeline.create).toHaveBeenCalledTimes(2)
  })

  it('modelo que não carrega volta para a câmera crua, sem desligar a câmera', async () => {
    blur()
    const { media, shown, on } = setup()
    const raw = await on()
    pipelines[0].onError?.('segmenter')
    await flush()
    expect(pipelines[0].detach).toHaveBeenCalled()
    expect(media.replaceCamera).toHaveBeenCalledWith(raw)
    expect(shown()).toBe(raw)
    expect(showToast.error).toHaveBeenCalledWith(expect.stringMatching(/fundo/))
  })

  it('ligar o fundo com a câmera aberta troca o stream sem reabrir a câmera', async () => {
    const { media, shown, on } = setup()
    const raw = await on()
    rtc.getCameraStream.mockClear()
    blur()
    await flush()
    expect(rtc.getCameraStream).not.toHaveBeenCalled()
    expect(bgPipeline.create.mock.calls[0][0]).toBe(raw)
    expect(media.replaceCamera).toHaveBeenCalledWith(pipelines[0].stream)
    expect(shown()).toBe(pipelines[0].stream)
  })

  it('desligar o fundo com a câmera aberta volta para a câmera crua', async () => {
    blur()
    const { media, shown, on } = setup()
    const raw = await on()
    noBackground()
    await flush()
    expect(pipelines[0].detach).toHaveBeenCalledTimes(1)
    expect(pipelines[0].destroy).not.toHaveBeenCalled()
    expect(media.replaceCamera).toHaveBeenLastCalledWith(raw)
    expect(shown()).toBe(raw)
    expect(allStopped(raw)).toBe(false)
  })

  it('trocar de desfoque para imagem não recria nada', async () => {
    blur()
    const { media, on } = setup()
    await on()
    useVideoSettingsStore.getState().addCustom('data:image/jpeg;base64,AAA')
    await flush()
    expect(bgPipeline.create).toHaveBeenCalledTimes(1)
    expect(media.replaceCamera).not.toHaveBeenCalled()
  })

  it('GIF salvo que termina de carregar com a câmera aberta liga o efeito', async () => {
    useVideoSettingsStore.setState({
      background: { mode: 'image', image: { kind: 'custom', id: 'g1' } },
      customs: [{ id: 'g1', dataUrl: '', animated: true }]
    })
    const { media, on } = setup()
    await on()
    expect(bgPipeline.create).not.toHaveBeenCalled()
    // o IndexedDB respondeu: o GIF ganhou o blob: da sessão
    useVideoSettingsStore.setState({
      customs: [{ id: 'g1', dataUrl: 'blob:test/0', animated: true }]
    })
    await flush()
    expect(bgPipeline.create).toHaveBeenCalledTimes(1)
    expect(media.replaceCamera).toHaveBeenCalledWith(pipelines[0].stream)
  })
})

describe('trocar de câmera', () => {
  it('sem câmera ligada só guarda a escolha', async () => {
    await setup().camera.setDevice('cam-2')
    expect(useVideoSettingsStore.getState().cameraId).toBe('cam-2')
    expect(rtc.getCameraStream).not.toHaveBeenCalled()
  })

  it('ao vivo, sem efeito: troca a track publicada e para a câmera antiga', async () => {
    const { camera, media, shown, on } = setup()
    const old = await on()
    const next = fakeStream()
    rtc.getCameraStream.mockResolvedValue(next)
    await camera.setDevice('cam-2')
    expect(rtc.getCameraStream).toHaveBeenLastCalledWith('cam-2')
    expect(media.replaceCamera).toHaveBeenCalledWith(next)
    expect(allStopped(old)).toBe(true)
    expect(allStopped(next)).toBe(false)
    expect(shown()).toBe(next)
  })

  it('ao vivo, com efeito: o pipeline troca a fonte e nada é republicado', async () => {
    blur()
    const { camera, media, shown, on } = setup()
    await on()
    const next = fakeStream()
    rtc.getCameraStream.mockResolvedValue(next)
    await camera.setDevice('cam-2')
    expect(pipelines[0].setSource).toHaveBeenCalledWith(next)
    expect(media.replaceCamera).not.toHaveBeenCalled()
    expect(shown()).toBe(pipelines[0].stream)
  })

  it('câmera que não abre: avisa, mantém a atual e volta a escolha', async () => {
    const { camera, shown, on } = setup()
    const old = await on()
    rtc.getCameraStream.mockRejectedValue(new Error('ocupada'))
    await camera.setDevice('cam-2')
    expect(useVideoSettingsStore.getState().cameraId).toBe('')
    expect(shown()).toBe(old)
    expect(allStopped(old)).toBe(false)
    expect(showToast.error).toHaveBeenCalledWith(expect.stringMatching(/câmera/))
  })

  it('falha ao publicar a nova: para a nova, mantém a atual', async () => {
    const { camera, media, shown, on } = setup()
    const old = await on()
    const next = fakeStream()
    rtc.getCameraStream.mockResolvedValue(next)
    media.replaceCamera.mockRejectedValueOnce(new Error('x'))
    await camera.setDevice('cam-2')
    expect(allStopped(next)).toBe(true)
    expect(allStopped(old)).toBe(false)
    expect(shown()).toBe(old)
  })

  it('a câmera nova chega depois de a chamada acabar: é parada', async () => {
    const { camera, leave, on } = setup()
    await on()
    const opening = Promise.withResolvers<MediaStream>()
    rtc.getCameraStream.mockReturnValue(opening.promise)
    const changing = camera.setDevice('cam-2')
    await flush() // a troca já começou a abrir a câmera nova
    leave()
    const next = fakeStream()
    opening.resolve(next)
    await changing
    expect(allStopped(next)).toBe(true)
  })
})
