import { putScreenPreview } from '../api/calls'
import { ScreenShareSetupError } from '../lib/displayMedia'
import type { CallMedia } from '../lib/livekit'
import { nativePreviewSnapshot } from '../lib/nativeLivePreview'
import {
  followNativeLive,
  nativeLiveActive,
  setNativeLiveQuality,
  stopNativeLive,
  tryNativeLive,
  type HandedOver,
  type NativeLiveOutcome
} from '../lib/nativeLiveShare'
import { askScreenQuality, getDisplayStream } from '../lib/rtc'
import { notifyScreenShareEnded, releaseMediaStream, stopStreamTracks } from '../lib/screenCleanup'
import { createPreviewSender } from '../lib/screenPreviewFlow'
import { sameScreenQuality, ScreenQualityQueue } from '../lib/screenQualityQueue'
import {
  rememberStreamQuality,
  saveScreenQuality,
  streamQuality,
  type ScreenShareQuality
} from '../lib/screenShareQuality'
import { captureScreenPreview } from '../lib/screenSnapshot'
import { streamBlockReason } from '../lib/voicePermissions'
import {
  abortWindowAudio,
  notePickedSource,
  resetWindowAudio,
  takeWindowAudio,
  type WindowAudio
} from '../lib/windowAudio'
import { showToast } from '../../../shared/store/toastStore'
import type { CallState } from './callStore'

// A minha live na chamada em que estou, pelo motor nativo ou pelo Chromium:
// escolher a tela, pôr no ar, trocar a qualidade e parar. Recebe do callStore só
// o que usa; o estado que a UI lê continua lá.

// Aviso com instruções de instalação (portal de tela no Linux): dá tempo de ler.
const SETUP_TOAST_MS = 20000

type Update = Partial<CallState> | ((state: CallState) => Partial<CallState>)

export interface ScreenShareDeps {
  get: () => CallState
  set: (update: Update) => void
  /** Conexão com a sala de mídia da chamada atual. */
  media: () => CallMedia | null
  /** Trocando de chamada: nada de tela agora. */
  busy: () => boolean
  meId: () => string | undefined
  /** Conta aos outros se estou transmitindo (call:screen). */
  announce: (callId: string | null, active: boolean) => void
}

export interface ScreenShareSession {
  start: () => Promise<void>
  stop: () => void
  updateQuality: (quality: ScreenShareQuality) => void
  /** Conectei à sala: publica a tela ligada antes disso (ou leva a live nativa junto). */
  publishPending: (connection: CallMedia, callId: string) => Promise<void>
  /** Reenvia ao servidor se estou transmitindo (ou não): corrige o que se perdeu na queda. */
  sendState: (callId: string) => void
  /** Alguém abriu meu cartão de perfil: manda uma foto pequena da tela. */
  sendPreview: (callId: string) => void
  /** A chamada acabou: desliga tudo sem avisar o servidor. */
  release: () => void
}

/** Foto da própria tela para a prévia no cartão de perfil, só quando o servidor pede. */
const sendScreenPreview = createPreviewSender({
  capture: (stream: MediaStream) => nativePreviewSnapshot(stream) ?? captureScreenPreview(stream),
  upload: putScreenPreview
})

function explainPickFailure(err: unknown): void {
  // Ex.: Linux sem o xdg-desktop-portal: diz o que instalar.
  if (err instanceof ScreenShareSetupError) showToast.error(err.message, SETUP_TOAST_MS)
  // NotAllowedError: usuário cancelou o picker — sem toast.
  else if ((err as DOMException)?.name !== 'NotAllowedError')
    showToast.error('Não foi possível compartilhar a tela.')
}

export function createScreenShare(deps: ScreenShareDeps): ScreenShareSession {
  const { get, set, media } = deps
  /** A captura do Chromium (null na live nativa). */
  let screen: MediaStream | null = null
  let pending = false
  /** O Chromium está assumindo a live nativa que caiu: para a sala, ela segue no ar. */
  let takingOver = false
  // Som só da janela compartilhada (Windows), quando o helper nativo captura
  let windowAudio: WindowAudio | null = null

  /** Trocas de qualidade da minha live (Chromium), uma de cada vez. */
  const qualities = new ScreenQualityQueue<CallMedia>({
    isCurrent: (request) =>
      screen === request.stream &&
      media() === request.connection &&
      get().callId === request.callId,
    applied: (request) => {
      rememberStreamQuality(request.stream, request.quality)
      saveScreenQuality(request.quality)
      set({ screenShareQuality: { ...request.quality } })
    },
    failed: () => showToast.error('Não foi possível alterar a qualidade da transmissão.'),
    idle: () => set({ pendingScreenQuality: null })
  })

  /** A minha live está no ar; `stream` é o que eu vejo dela (null = ainda vem do servidor). */
  const markSharing = (quality: ScreenShareQuality, stream: MediaStream | null): void => {
    const meId = deps.meId()
    set((prev) => ({
      isScreenSharing: true,
      screenShareQuality: quality,
      localScreenStream: stream,
      screenSharers: meId ? Array.from(new Set([...prev.screenSharers, meId])) : prev.screenSharers,
      focusedScreenUserId: prev.focusedScreenUserId ?? meId ?? null
    }))
    deps.announce(get().callId, true)
  }

  /**
   * O Chromium assume a live nativa que caiu. Ela só acaba se ele não conseguir (ou se eu
   * parar antes): avisar o fim tiraria quem assiste do destaque e zeraria os espectadores.
   */
  const takeOver = async (handedOver: HandedOver): Promise<void> => {
    set({ localScreenStream: null })
    takingOver = true
    try {
      if (canStart()) await launch(handedOver)
    } finally {
      takingOver = false
    }
    if (screen) return
    notifyScreenShareEnded()
    // Mesmo se a chamada foi refeita no meio: ela também ouviu que a live está no ar.
    if (get().isScreenSharing) markStopped()
  }

  /** A live nativa acabou sem eu pedir: parou de vez, ou volta pelo Chromium. */
  const onNativeEnded = (outcome: NativeLiveOutcome): void => {
    if (outcome.next === 'chromium' && get().isScreenSharing && !screen)
      return void takeOver(outcome)
    // Já parei: a fonte entregue ao Chromium não pode valer para a próxima live.
    if (outcome.next === 'chromium') notifyScreenShareEnded()
    if (get().isScreenSharing && !screen) stop()
    if (outcome.next !== 'pickAgain') return
    showToast.error('A transmissão pelo motor nativo caiu. Escolha a tela de novo.')
    if (!outcome.needsClick) void start()
  }

  /**
   * Live pelo motor nativo (docs/adr/0031 e 0135); `done` = resolvido (no ar ou a
   * pessoa desistiu no seletor), senão a qualidade para seguir pelo Chromium.
   */
  const shareNatively = async (
    quality: ScreenShareQuality | null
  ): Promise<ScreenShareQuality | null | 'done'> => {
    const callId = get().callId
    const connection = media()
    if (!connection || !callId) return quality
    const isCurrent = (): boolean => get().callId === callId && get().status === 'active'
    const result = await tryNativeLive({
      callId,
      quality,
      media: connection,
      isCurrent,
      onQuality: (screenShareQuality) => set({ screenShareQuality }),
      onEnded: onNativeEnded
    })
    if (result.status === 'fallback') return result.quality ?? quality
    if (result.status === 'cancelled') return 'done'
    if (isCurrent()) markSharing(result.quality, result.stream)
    else stopNativeLive(media())
    return 'done'
  }

  /**
   * Qualidade (seletor do sistema), motor nativo ou o stream do Chromium. null =
   * resolvido sem stream (live nativa, desistiu no seletor ou falhou com aviso).
   * `handedOver`: a live nativa que caiu, com a fonte já entregue ao Chromium.
   */
  const pickScreen = async (handedOver: HandedOver | null): Promise<MediaStream | null> => {
    resetWindowAudio()
    try {
      if (handedOver) {
        notePickedSource(handedOver.sourceId)
        return await getDisplayStream(handedOver.quality)
      }
      const quality = await shareNatively(await askScreenQuality())
      return quality === 'done' ? null : await getDisplayStream(quality)
    } catch (err) {
      abortWindowAudio()
      notifyScreenShareEnded()
      explainPickFailure(err)
      return null
    }
  }

  /** Com o seletor aberto a chamada acabou ou mudou, ou parei a live que o Chromium assumia. */
  const abandoned = (callId: string | null): boolean => {
    const now = get()
    if (now.callId !== callId || now.status !== 'active') return true
    return takingOver && !now.isScreenSharing
  }

  /** Janela no Windows: o som vem do helper (só o app da janela). false = não é mais para transmitir. */
  const addWindowAudio = async (stream: MediaStream, callId: string | null): Promise<boolean> => {
    const captured = await takeWindowAudio()
    if (abandoned(callId)) {
      captured?.stop()
      stopStreamTracks(stream)
      notifyScreenShareEnded()
      return false
    }
    if (captured) {
      // O som da janela substitui qualquer som de sistema da captura.
      stream.getAudioTracks().forEach((t) => {
        stream.removeTrack(t)
        t.stop()
      })
      windowAudio = captured
      stream.addTrack(captured.track)
    }
    return true
  }

  const publish = async (connection: CallMedia, stream: MediaStream): Promise<void> => {
    const published = await connection.publishScreen(stream).then(
      () => true,
      () => false
    )
    if (screen !== stream) {
      // Parei nesse meio tempo: o `unpublish` do `stop` ainda não a encontrava na sala (nem o
      // vídeo, se foi só o som que falhou).
      await connection.unpublish(stream).catch(() => {})
    } else if (!published && media() === connection) {
      // Se foi a sala que caiu no meio, a próxima conexão publica (`publishPending`).
      showToast.error('Não foi possível transmitir a tela.')
      stop()
    }
  }

  /** A live pelo Chromium: no ar e publicada; parar pela barra do sistema encerra. */
  const goLive = async (stream: MediaStream): Promise<void> => {
    screen = stream
    markSharing(streamQuality(stream), stream)
    stream.getVideoTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (get().isScreenSharing) stop()
      })
    })
    const connection = media()
    if (connection) await publish(connection, stream)
  }

  const canStart = (): boolean => {
    const { status, canStream } = get()
    if (status !== 'active' || deps.busy() || pending) return false
    const blocked = streamBlockReason(canStream)
    if (blocked) showToast.error(blocked)
    return !blocked
  }

  const start = async (): Promise<void> => {
    if (!get().isScreenSharing && canStart()) await launch(null)
  }

  const launch = async (handedOver: HandedOver | null): Promise<void> => {
    const { callId } = get()
    pending = true
    try {
      const stream = await pickScreen(handedOver)
      if (stream && (await addWindowAudio(stream, callId))) await goLive(stream)
    } finally {
      pending = false
    }
  }

  /** Larga a captura e tudo que anda junto com ela. */
  const drop = (): MediaStream | null => {
    const stream = screen
    screen = null
    qualities.clear()
    windowAudio?.stop()
    windowAudio = null
    return stream
  }

  const stop = (): void => {
    if (!get().isScreenSharing && !screen) return
    const stream = drop()
    stopNativeLive(media())
    if (stream) {
      releaseMediaStream(media(), stream)
      notifyScreenShareEnded()
    }
    markStopped()
  }

  /** A minha live acabou, para mim e para a sala. */
  const markStopped = (): void => {
    const { callId } = get()
    const meId = deps.meId()
    set((prev) => ({
      isScreenSharing: false,
      screenShareQuality: null,
      pendingScreenQuality: null,
      localScreenStream: null,
      screenSharers: prev.screenSharers.filter((id) => id !== meId),
      focusedScreenUserId: prev.focusedScreenUserId === meId ? null : prev.focusedScreenUserId
    }))
    if (callId) deps.announce(callId, false)
  }

  /** A troca só vale com a live do Chromium no ar e publicada. */
  const queueQuality = (quality: ScreenShareQuality): void => {
    const { status, isScreenSharing, pendingScreenQuality, screenShareQuality, callId } = get()
    const connection = media()
    if (status !== 'active' || !isScreenSharing || !screen || !connection) return
    if (pending || deps.busy()) return
    if (sameScreenQuality(pendingScreenQuality ?? screenShareQuality, quality)) return
    set({ pendingScreenQuality: { ...quality } })
    qualities.push({ stream: screen, connection, callId, quality: { ...quality } })
  }

  return {
    start,
    stop,

    updateQuality: (quality) => {
      const applied = setNativeLiveQuality(quality)
      if (!applied) return queueQuality(quality)
      saveScreenQuality(applied)
      set({ screenShareQuality: { ...applied } })
    },

    publishPending: async (connection, callId) => {
      followNativeLive(connection, callId)
      if (screen) await publish(connection, screen)
    },

    sendState: (callId) =>
      deps.announce(
        callId,
        screen !== null || nativeLiveActive() || (takingOver && get().isScreenSharing)
      ),

    sendPreview: (callId) => {
      const { localScreenStream, isScreenSharing, callId: current } = get()
      if (!localScreenStream || !isScreenSharing || current !== callId) return
      void sendScreenPreview(callId, localScreenStream)
    },

    release: () => {
      const stream = drop()
      if (stream) notifyScreenShareEnded()
      stopStreamTracks(stream)
      stopNativeLive(null)
    }
  }
}
