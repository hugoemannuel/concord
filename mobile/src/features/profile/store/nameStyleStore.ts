import { create } from 'zustand'
import type { NameStyle } from '../lib/nameStyle'

interface NameStyleState {
  /** O estilo mais novo de cada pessoa, dos eventos de perfil: vale no lugar do que veio com a mensagem ou a lista. */
  styles: Record<string, Partial<NameStyle>>
  put: (userId: string, style: Partial<NameStyle>) => void
  reset: () => void
}

export const useNameStyleStore = create<NameStyleState>((set) => ({
  styles: {},
  put: (userId, style) => set((s) => ({ styles: { ...s.styles, [userId]: style } })),
  reset: () => set({ styles: {} })
}))
