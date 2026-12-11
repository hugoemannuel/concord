import { create } from 'zustand'

const KEY = 'concord:participant-strip-hidden'
const SHOW_NON_VIDEO_KEY = 'concord:participant-strip-show-non-video'

// Lembrado neste computador; sem armazenamento disponível, vale o padrão.
function load(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function save(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0')
  } catch {
    // Sem armazenamento: vale só até fechar o app.
  }
}

interface ParticipantStripState {
  /** Faixa de participantes (embaixo da live em destaque ou do mosaico) oculta. */
  hidden: boolean
  toggle: () => void
  /** Quem está sem vídeo aparece na faixa (padrão desligado, estilo Discord). */
  showNonVideo: boolean
  toggleNonVideo: () => void
}

export const useParticipantStripStore = create<ParticipantStripState>()((set, get) => ({
  hidden: load(KEY),
  toggle: () => {
    const hidden = !get().hidden
    save(KEY, hidden)
    set({ hidden })
  },
  showNonVideo: load(SHOW_NON_VIDEO_KEY),
  toggleNonVideo: () => {
    const showNonVideo = !get().showNonVideo
    save(SHOW_NON_VIDEO_KEY, showNonVideo)
    set({ showNonVideo })
  }
}))
