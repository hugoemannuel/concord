import { showToast } from '../../../shared/store/toastStore'
import type { CallMedia } from './livekit'
import { notifyScreenShareEnded, releaseMediaStream } from './screenCleanup'
import type { WindowAudio } from './windowAudio'

// A captura do Chromium que está no ar: publica na sala, troca por outra, acaba quando a
// janela fecha e solta tudo que anda junto com ela. O estado da chamada fica no screenShareSession.

export interface LiveCaptureDeps {
  /** Conexão com a sala de mídia da chamada atual. */
  media: () => CallMedia | null
  /** A janela fechou, ou a sala recusou a live: ela acaba para todos. */
  stop: () => void
}

export interface LiveCapture {
  /** O que está no ar; null = nada (a live nativa não passa por aqui). */
  stream: () => MediaStream | null
  /**
   * A live passa a ser esta captura. Se havia outra, a nova entra na sala antes de ela sair:
   * na ordem contrária quem assiste perde a live (docs/adr/0139 e 0150).
   */
  putOnAir: (stream: MediaStream, sound: WindowAudio | null) => Promise<void>
  /** Conectei à sala: publica a captura ligada antes disso, se houver. */
  publish: (connection: CallMedia) => Promise<void>
  /** Tira da sala (se houver conexão) e para tudo. */
  release: (connection: CallMedia | null) => void
}

export function createLiveCapture({ media, stop }: LiveCaptureDeps): LiveCapture {
  let screen: MediaStream | null = null
  /** A que foi trocada, na sala até a nova entrar. */
  let leaving: MediaStream | null = null
  // Som só da janela compartilhada (Windows), quando o helper nativo captura
  let sound: WindowAudio | null = null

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
      // Se foi a sala que caiu no meio, a próxima conexão publica (`publish`).
      showToast.error('Não foi possível transmitir a tela.')
      stop()
    }
  }

  /** A captura antiga cala já: os dois sons juntos dobrariam para quem assiste. */
  const retire = (): void => {
    leaving = screen
    // Sem parar o helper: o main já o trocou pelo da janela nova.
    sound?.detach()
    leaving?.getAudioTracks().forEach((track) => track.stop())
  }

  return {
    stream: () => screen,

    putOnAir: async (stream, streamSound) => {
      retire()
      screen = stream
      sound = streamSound
      // Parar pela barra do sistema também encerra.
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (screen === stream) stop()
        })
      })
      const connection = media()
      if (connection) await publish(connection, stream)
      if (leaving) releaseMediaStream(connection, leaving)
      leaving = null
    },

    publish: async (connection) => {
      if (screen) await publish(connection, screen)
    },

    release: (connection) => {
      const streams = [screen, leaving].filter((stream) => stream !== null)
      screen = null
      leaving = null
      sound?.stop()
      sound = null
      streams.forEach((stream) => releaseMediaStream(connection, stream))
      if (streams.length > 0) notifyScreenShareEnded()
    }
  }
}
