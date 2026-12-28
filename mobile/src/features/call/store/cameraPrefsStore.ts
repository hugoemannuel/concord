import { create } from 'zustand'
import { loadJson, saveJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha-video'

export type CameraFacing = 'user' | 'environment'

interface CameraPrefsState {
  /** Qual câmera abre: a da frente ou a de trás. A prévia e a chamada usam a mesma, para ninguém aparecer pela outra. */
  facing: CameraFacing
  /** "Sempre ver prévia do vídeo" antes de ligar a câmera (só isto fica salvo no aparelho). */
  alwaysPreview: boolean
  hydrate: () => Promise<void>
  flip: () => CameraFacing
  setAlwaysPreview: (on: boolean) => void
}

export const useCameraPrefsStore = create<CameraPrefsState>()((set, get) => ({
  facing: 'user',
  alwaysPreview: false,
  hydrate: async () => {
    const saved = (await loadJson(KEY)) as { alwaysPreview?: unknown } | null
    set({ alwaysPreview: saved?.alwaysPreview === true })
  },
  flip: () => {
    const facing = get().facing === 'user' ? 'environment' : 'user'
    set({ facing })
    return facing
  },
  setAlwaysPreview: (alwaysPreview) => {
    set({ alwaysPreview })
    void saveJson(KEY, { alwaysPreview })
  }
}))
