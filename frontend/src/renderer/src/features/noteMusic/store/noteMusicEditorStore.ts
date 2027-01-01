import { create } from 'zustand'
import type { NoteMusicTarget } from '../lib/target'

// "Adicionar música" no cartão: o cartão fecha ao pedir (clicar fora dele já
// fecharia), então a janela mora no App (NoteMusicHost).

interface NoteMusicEditorState {
  target: NoteMusicTarget | null
  open: (target: NoteMusicTarget) => void
  close: () => void
}

export const useNoteMusicEditor = create<NoteMusicEditorState>()((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null })
}))
