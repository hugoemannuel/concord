import { create } from 'zustand'
import type { UploadFile } from '../../../shared/api/upload'
import type { CropKind } from '../lib/crop/cropMath'

export interface CropRequest {
  file: UploadFile
  kind: CropKind
}

interface CropState {
  request: CropRequest | null
  /** Abre o "Editar imagem" e espera: o arquivo recortado, ou null se a pessoa desistiu. */
  open: (request: CropRequest) => Promise<UploadFile | null>
  finish: (result: UploadFile | null) => void
}

let answer: ((result: UploadFile | null) => void) | null = null

/** O recorte de imagem aberto agora (a folha fica em ImageCropHost e serve a qualquer tela). */
export const useCropStore = create<CropState>((set, get) => ({
  request: null,
  open: (request) => {
    get().finish(null)
    set({ request })
    return new Promise((resolve) => {
      answer = resolve
    })
  },
  finish: (result) => {
    const waiting = answer
    answer = null
    set({ request: null })
    waiting?.(result)
  }
}))
