import { create } from 'zustand'
import type { PickedFile } from '../../chat/lib/attachments'
import type { EditState } from '../lib/editState'

export interface EditRequest {
  /** O arquivo como a pessoa escolheu, sem edição nenhuma. */
  original: PickedFile
  /** A edição já feita, para continuar de onde parou. */
  state: EditState
}

export interface EditResult {
  /** O arquivo a enviar: o editado ou, sem nada mudado, o próprio original. */
  file: PickedFile
  edit?: EditRequest
}

interface ImageEditorState {
  request: EditRequest | null
  /** Abre o editor e espera: o resultado, ou null se a pessoa desistiu. */
  open: (request: EditRequest) => Promise<EditResult | null>
  finish: (result: EditResult | null) => void
}

let answer: ((result: EditResult | null) => void) | null = null

/** A foto aberta no editor agora (ele fica no ImageEditorHost e serve a qualquer tela com anexo). */
export const useImageEditorStore = create<ImageEditorState>((set, get) => ({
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
