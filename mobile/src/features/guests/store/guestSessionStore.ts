import { create } from 'zustand'
import type { GuestPass } from '../api/guestInvites'

/**
 * A call de quem entrou SEM conta (o token de visitante está no authStore, com o status 'guest'): por qual link
 * entrou, o acesso atual e por que acabou. Só na memória: fechou o app, volta a abrir o link. Quem tem conta não
 * usa isto: as visitas dele ficam no guestVisitsStore.
 */
interface GuestSessionState {
  /** Token do link de convite por onde entrou. */
  link: string | null
  pass: GuestPass | null
  /** Por que acabou (guest:ended, 'expired' ou 'left' ao sair), até a pessoa sair da tela final. */
  ended: string | null
  start: (link: string, pass: GuestPass) => void
  setPass: (pass: GuestPass) => void
  end: (reason: string) => void
  clear: () => void
}

const EMPTY = { link: null, pass: null, ended: null }

export const useGuestSessionStore = create<GuestSessionState>()((set) => ({
  ...EMPTY,
  start: (link, pass) => set({ link, pass, ended: null }),
  setPass: (pass) => set({ pass }),
  // O primeiro motivo vale: sair não vira "o prazo acabou" quando o aviso do servidor chega depois.
  end: (reason) => set((s) => (s.ended ? s : { ended: reason })),
  clear: () => set(EMPTY)
}))
