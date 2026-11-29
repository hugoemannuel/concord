// De quem é a live que um <video> está mostrando: a minha (localScreenStream)
// ou a de alguém que estou assistindo (screenStreams). Câmera e outros = null.

export interface LiveOwner {
  userId: string
  local: boolean
}

export function liveOwner(
  stream: MediaStream,
  localScreen: MediaStream | null,
  screenStreams: Record<string, MediaStream>,
  meId: string
): LiveOwner | null {
  if (stream === localScreen) return { userId: meId, local: true }
  for (const [userId, screen] of Object.entries(screenStreams)) {
    if (screen === stream) return { userId, local: false }
  }
  return null
}

/** Esc fecha o painel de estatísticas (e não sai da tela cheia/foco junto). */
export const closesStatsPanel = (key: string): boolean => key === 'Escape'

/** Evita que a prévia da própria tela continue compondo quadros na GPU atrás do jogo. */
export const shouldRenderVideo = (isLocalScreen: boolean, background: boolean): boolean =>
  !(isLocalScreen && background)

export interface VideoPlayback {
  pause(): void
  play(): Promise<void>
}

export interface VideoSurface extends VideoPlayback {
  srcObject: MediaProvider | null
}

/** Anexa o stream ao <video> e devolve o cleanup para desmontagem/troca. */
export function attachVideoStream(el: VideoSurface, stream: MediaStream): () => void {
  el.srcObject = stream
  return () => {
    el.pause()
    el.srcObject = null
  }
}

/** Pausa sem apagar para preto (congela no 2º monitor e zera composição a 60 FPS). */
export function syncVideoPlayback(el: VideoPlayback, active: boolean): void {
  if (!active) {
    el.pause()
    return
  }
  void el.play().catch(() => {})
}
