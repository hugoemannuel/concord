import { create } from 'zustand'

export type ToastTone = 'info' | 'error'

export interface Toast {
  id: number
  text: string
  tone: ToastTone
}

/** Aviso curto no rodapé (o toast do desktop): um por vez, some sozinho. */
interface ToastState {
  current: Toast | null
  show: (text: string, tone?: ToastTone) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToastStore = create<ToastState>()((set) => ({
  current: null,
  show: (text, tone = 'info') => set({ current: { id: nextId++, text, tone } }),
  // Só fecha o aviso que pediu: um novo que chegou no meio não some antes da hora.
  dismiss: (id) => set((s) => (s.current?.id === id ? { current: null } : s))
}))

export const showToast = (text: string, tone?: ToastTone): void => useToastStore.getState().show(text, tone)
