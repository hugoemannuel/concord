// Cópia do desktop (frontend/src/renderer/src/features/noteMusic/store/noteMusicPlayerStore.ts).
import { create } from 'zustand'
import { claimSoloAudio } from '../../../shared/lib/soloAudio'
import { showToast } from '../../../shared/store/toastStore'
import { playSource, type ClipSource } from '../lib/clipOutput'

// A música da nota só toca no toque, uma por vez, e para quando o perfil fecha (quem mostra o botão chama stop ao sair
// da tela).

interface NoteMusicPlayerState {
  /** Qual está tocando (null = nenhuma). */
  playing: string | null
  toggle: (key: string, source: ClipSource) => void
  /** Para esta, se for ela que está tocando. */
  stop: (key: string) => void
}

let stopCurrent: (() => void) | null = null

export const useNoteMusicPlayer = create<NoteMusicPlayerState>()((set, get) => {
  const play = (key: string, source: ClipSource): void => {
    const release = claimSoloAudio(() => get().stop(key))
    set({ playing: key })
    stopCurrent = playSource(source, (failed) => {
      release()
      if (get().playing === key) set({ playing: null })
      if (failed) showToast('Não deu para tocar a música.', 'error')
    })
  }
  return {
    playing: null,
    toggle: (key, source) => {
      if (get().playing === key) get().stop(key)
      else play(key, source)
    },
    stop: (key) => {
      if (get().playing === key) stopCurrent?.()
    }
  }
})
