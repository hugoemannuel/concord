import {
  createBackgroundPipeline,
  type BackgroundEffect,
  type BackgroundPipeline
} from '../lib/backgroundPipeline'
import type { CallMedia } from '../lib/livekit'
import { getCameraStream } from '../lib/rtc'
import { releaseMediaStream, stopStreamTracks } from '../lib/screenCleanup'
import { needsPipeline, resolveBackgroundEffect, sameBackground } from '../lib/videoBackground'
import { streamBlockReason } from '../lib/voicePermissions'
import { showToast } from '../../../shared/store/toastStore'
import type { CallState } from './callStore'
import { useVideoModalStore } from './videoModalStore'
import { useVideoSettingsStore } from './videoSettingsStore'

// A minha câmera na chamada em que estou: ligar, aplicar o fundo, publicar, trocar de
// dispositivo e desligar. Recebe do callStore só o que usa; o estado que a UI lê
// (localCameraStream) continua lá.

type VideoSettings = ReturnType<typeof useVideoSettingsStore.getState>

export interface CameraDeps {
  get: () => CallState
  set: (update: Partial<CallState>) => void
  /** Conexão com a sala de mídia da chamada atual. */
  media: () => CallMedia | null
  /** Trocando de chamada: nada de câmera agora. */
  busy: () => boolean
}

export interface CameraSession {
  /** `skipPreview`: já passou pela prévia (o botão "Ligar câmera" dela). */
  toggle: (opts?: { skipPreview?: boolean }) => Promise<void>
  /** Troca a câmera ('' = padrão); com a câmera ligada, troca ao vivo. */
  setDevice: (deviceId: string) => Promise<void>
  /** Conectei à sala: publica a câmera ligada antes disso. */
  publishPending: (connection: CallMedia) => Promise<void>
  stop: () => void
  /** As configurações de vídeo mudaram: liga ou desliga o efeito na câmera aberta. */
  followBackground: (settings: VideoSettings, previous: VideoSettings) => void
  /** A chamada acabou: desliga tudo sem mexer na sala. */
  release: () => void
}

/** O fundo escolhido, já com a imagem resolvida (lido a cada quadro pelo pipeline). */
function currentEffect(): BackgroundEffect {
  const { background, customs } = useVideoSettingsStore.getState()
  return resolveBackgroundEffect(background, customs)
}

/** A câmera escolhida; null se não abriu (já avisado). */
async function openCamera(): Promise<MediaStream | null> {
  try {
    return await getCameraStream(useVideoSettingsStore.getState().cameraId)
  } catch (err) {
    if ((err as DOMException)?.name !== 'NotAllowedError')
      showToast.error('Não foi possível acessar a câmera.')
    return null
  }
}

export function createCamera({ get, set, media, busy }: CameraDeps): CameraSession {
  /** O que é publicado e aparece no tile. Com efeito de fundo é o stream do pipeline. */
  let camera: MediaStream | null = null
  /** A câmera de verdade (igual a `camera` quando não há efeito). */
  let raw: MediaStream | null = null
  /** A vez em que liguei a câmera (null = desligada): trocar de dispositivo ou de fundo não muda. */
  let turnedOn: symbol | null = null
  /** Pipeline do efeito de fundo (null = câmera crua). */
  let pipeline: BackgroundPipeline | null = null
  /** O modelo do efeito falhou: não tenta de novo até o usuário escolher outro fundo. */
  let effectUnavailable = false
  /** Trocas da câmera (dispositivo, efeito) uma por vez. */
  let queue: Promise<void> = Promise.resolve()
  /** Publicação em andamento: trocar o stream antes dela terminar não acharia a track. */
  let publishing: Promise<void> = Promise.resolve()

  const show = (stream: MediaStream | null): void => {
    camera = stream
    set({ localCameraStream: stream })
  }

  const wantsEffect = (): boolean => {
    const { background, customs } = useVideoSettingsStore.getState()
    return !effectUnavailable && needsPipeline(background, customs)
  }

  /** Uma troca da câmera por vez; um erro numa não trava as próximas. */
  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  /** Troca o stream publicado do pipeline pela câmera crua, sem desligar a câmera. */
  const dropEffect = async (): Promise<void> => {
    await publishing
    if (!pipeline || !raw) return
    const plain = pipeline.detach()
    pipeline = null
    try {
      await media()?.replaceCamera(plain)
    } catch {
      showToast.error('Não foi possível trocar o vídeo da câmera.')
    }
    if (raw === plain) show(plain)
  }

  /** O pipeline não conseguiu o modelo: volta para a câmera crua, com aviso. */
  const effectFailed = async (): Promise<void> => {
    effectUnavailable = true
    showToast.error('Não foi possível aplicar o fundo — usando a câmera normal.')
    await enqueue(dropEffect)
  }

  /** Cria o pipeline do efeito sobre a câmera; null (e aviso) se não der. */
  const makePipeline = (source: MediaStream): BackgroundPipeline | null => {
    try {
      return createBackgroundPipeline(source, currentEffect, undefined, () => void effectFailed())
    } catch {
      effectUnavailable = true
      showToast.error('Não foi possível aplicar o fundo — usando a câmera normal.')
      return null
    }
  }

  /** Liga o efeito sobre a câmera que já está publicada. */
  const addEffect = async (): Promise<void> => {
    await publishing
    const source = raw
    if (!source || pipeline || !camera) return
    const next = makePipeline(source)
    if (!next) return
    try {
      await media()?.replaceCamera(next.stream)
    } catch {
      next.detach()
      showToast.error('Não foi possível aplicar o fundo.')
      return
    }
    if (raw !== source) {
      next.detach()
      return
    }
    pipeline = next
    show(next.stream)
  }

  /**
   * O que vai para a prévia e para a sala: a câmera com o fundo escolhido, ou crua se
   * não há fundo ou o pipeline falhou.
   */
  const withEffect = (source: MediaStream): MediaStream => {
    pipeline = wantsEffect() ? makePipeline(source) : null
    return pipeline?.stream ?? source
  }

  /** Câmera desligada pelo SO/app (ex.: desplugou) desliga a transmissão dela. */
  const watchEnded = (source: MediaStream): void => {
    source.getVideoTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (get().status === 'active' && raw === source) void toggle()
      })
    })
  }

  const stop = (): void => {
    if (!camera) return
    const stream = camera
    const effect = pipeline
    turnedOn = null
    raw = null
    pipeline = null
    show(null)
    releaseMediaStream(media(), stream)
    // A câmera por trás do efeito apaga já: com a sala travada a negociação leva segundos.
    effect?.destroy()
  }

  const publish = async (connection: CallMedia, stream: MediaStream): Promise<void> => {
    const mine = turnedOn
    const run = connection.publishCamera(stream).then(
      () => true,
      () => false
    )
    publishing = run.then(() => {})
    const published = await run
    if (turnedOn !== mine) {
      // Desliguei nesse meio tempo: o `unpublish` do `stop` ainda não a encontrava na sala.
      await connection.unpublish(stream).catch(() => {})
    } else if (!published) {
      showToast.error('Não foi possível transmitir a câmera.')
      stop()
    }
  }

  /** Pode ligar agora? Diz o motivo se não; "sempre ver prévia" abre a prévia no lugar. */
  const canTurnOn = (skipPreview: boolean): boolean => {
    const blocked = streamBlockReason(get().canStream)
    if (blocked) {
      showToast.error(blocked)
      return false
    }
    if (skipPreview || !useVideoSettingsStore.getState().alwaysPreview) return true
    useVideoModalStore.getState().openPreview()
    return false
  }

  /** Enquanto o dispositivo abria a chamada acabou ou mudou, ou a câmera já é outra. */
  const outdated = (callId: string | null, expected: MediaStream | null): boolean =>
    get().callId !== callId || get().status !== 'active' || camera !== expected

  const turnOn = async (): Promise<void> => {
    const { callId } = get()
    const source = await openCamera()
    if (!source) return
    if (outdated(callId, null)) {
      stopStreamTracks(source)
      return
    }
    const stream = withEffect(source)
    turnedOn = Symbol('câmera ligada')
    raw = source
    show(stream)
    watchEnded(source)
    const connection = media()
    if (connection) await publish(connection, stream)
  }

  const toggle = async (opts?: { skipPreview?: boolean }): Promise<void> => {
    const { type, status } = get()
    if (type === null || status !== 'active' || busy()) return
    if (camera) stop()
    else if (canTurnOn(opts?.skipPreview ?? false)) await turnOn()
  }

  /** Passa a câmera ligada para `next`, na sala e na prévia. */
  const switchTo = async (next: MediaStream): Promise<void> => {
    if (pipeline) {
      pipeline.setSource(next) // para a câmera antiga
    } else {
      const old = raw
      await media()?.replaceCamera(next)
      stopStreamTracks(old)
      show(next)
    }
    raw = next
    watchEnded(next)
  }

  const setDevice = async (deviceId: string): Promise<void> => {
    const settings = useVideoSettingsStore.getState()
    const previous = settings.cameraId
    settings.setCameraId(deviceId)
    const live = camera
    const { callId, status } = get()
    if (!live || status !== 'active') return
    let next: MediaStream | null = null
    try {
      next = await getCameraStream(deviceId)
      if (outdated(callId, live)) stopStreamTracks(next)
      else await switchTo(next)
    } catch (err) {
      stopStreamTracks(next)
      useVideoSettingsStore.getState().setCameraId(previous)
      if ((err as DOMException)?.name !== 'NotAllowedError') {
        showToast.error('Não foi possível usar essa câmera.')
      }
    }
  }

  return {
    toggle,
    stop,
    setDevice: (deviceId) => enqueue(() => setDevice(deviceId)),

    publishPending: async (connection) => {
      if (camera) await publish(connection, camera)
    },

    // Ligar/desligar o efeito troca o stream publicado (canvas x câmera crua, sem piscar,
    // via replaceTrack). Mudar de imagem ou de desfoque para imagem não precisa: o
    // pipeline lê o fundo a cada quadro.
    followBackground: (settings, previous) => {
      const changed = !sameBackground(settings.background, previous.background)
      // Um GIF salvo que acabou de carregar do IndexedDB também liga o efeito sem trocar a escolha.
      const flipped =
        needsPipeline(settings.background, settings.customs) !==
        needsPipeline(previous.background, previous.customs)
      if (!changed && !flipped) return
      // Escolheu outro fundo: vale tentar de novo mesmo que o modelo tenha falhado antes.
      if (changed) effectUnavailable = false
      if (!camera || get().status !== 'active') return
      void enqueue(async () => {
        if (wantsEffect() && !pipeline) await addEffect()
        else if (!wantsEffect() && pipeline) await dropEffect()
      })
    },

    release: () => {
      stopStreamTracks(camera)
      stopStreamTracks(raw)
      pipeline?.destroy()
      turnedOn = null
      camera = null
      raw = null
      pipeline = null
    }
  }
}
