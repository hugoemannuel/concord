import { create } from 'zustand'

export type ToastTone = 'info' | 'error'

export interface ToastAction {
  label: string
  run: () => void
}

export interface Toast {
  id: number
  text: string
  tone: ToastTone
  /** Um botão no aviso ("Ver partida"): ele fica mais tempo na tela. */
  action?: ToastAction
}

/** Aviso curto no rodapé (o toast do desktop): um por vez, some sozinho. */
interface ToastState {
  current: Toast | null
  show: (text: string, tone?: ToastTone, action?: ToastAction) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToastStore = create<ToastState>()((set) => ({
  current: null,
  show: (text, tone = 'info', action) => set({ current: { id: nextId++, text, tone, action } }),
  // Só fecha o aviso que pediu: um novo que chegou no meio não some antes da hora.
  dismiss: (id) => set((s) => (s.current?.id === id ? { current: null } : s))
}))

export const showToast = (text: string, tone?: ToastTone): void => useToastStore.getState().show(text, tone)

/** Aviso com um botão (sem ele, um aviso comum). */
export const showToastAction = (text: string, action?: ToastAction): void => useToastStore.getState().show(text, 'info', action)
