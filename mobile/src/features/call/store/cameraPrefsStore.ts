import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha-video'

export type CameraFacing = 'user' | 'environment'

interface CameraPrefsState {
  /** Qual câmera abre: a da frente ou a de trás. A prévia e a chamada usam a mesma, para ninguém aparecer pela outra. */
  facing: CameraFacing
  /** "Sempre ver prévia do vídeo" antes de ligar a câmera (só isto fica salvo no aparelho). */
  alwaysPreview: boolean
  flip: () => CameraFacing
  setAlwaysPreview: (on: boolean) => void
}

export const useCameraPrefsStore = create<CameraPrefsState>()((set, get) => ({
  facing: 'user',
  alwaysPreview: (readSavedJson(KEY) as { alwaysPreview?: unknown } | null)?.alwaysPreview === true,
  flip: () => {
    const facing = get().facing === 'user' ? 'environment' : 'user'
    set({ facing })
    return facing
  },
  setAlwaysPreview: (alwaysPreview) => {
    set({ alwaysPreview })
    writeSavedJson(KEY, { alwaysPreview })
  }
}))
