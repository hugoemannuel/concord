import { create } from 'zustand'
import type { PublishAllowed } from '../lib/publishPermissions'

/** O que as permissões do canal me deixam fazer nesta chamada: falar e transmitir (tela e câmera). */
interface PublishState {
  canSpeak: boolean
  canStream: boolean
  set: (allowed: PublishAllowed) => void
  reset: () => void
}

export const usePublishStore = create<PublishState>()((set) => ({
  canSpeak: true,
  canStream: true,
  set: ({ microphone, stream }) => set({ canSpeak: microphone, canStream: stream }),
  reset: () => set({ canSpeak: true, canStream: true })
}))
