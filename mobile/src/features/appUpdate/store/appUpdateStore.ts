import { create } from 'zustand'
import type { UpdateManifest } from '../lib/appUpdate'

export type UpdateStatus = 'idle' | 'downloading' | 'ready' | 'failed'

interface AppUpdateState {
  status: UpdateStatus
  /** Versão nova oferecida com o app aberto ("Atualizar / Agora não"). */
  offer: UpdateManifest | null
  /** Versão obrigatória: o app fica bloqueado até instalar (ADR 0158). */
  required: UpdateManifest | null
  /** APK baixado esperando abrir o instalador (fica aqui durante uma chamada). */
  readyUri: string | null
  /** Versão que a pessoa dispensou com "Agora não" (vale até reabrir o app). */
  dismissedVersion: number | null
  lastCheckAt: number | null
  setStatus: (status: UpdateStatus) => void
  setOffer: (offer: UpdateManifest | null) => void
  setRequired: (required: UpdateManifest) => void
  dismiss: () => void
  setReady: (uri: string | null) => void
  markChecked: (now: number) => void
}

/** Atualização do APK (ADR 0084): só em memória, então reabrir o app zera o "Agora não". */
export const useAppUpdateStore = create<AppUpdateState>()((set) => ({
  status: 'idle',
  offer: null,
  required: null,
  readyUri: null,
  dismissedVersion: null,
  lastCheckAt: null,
  setStatus: (status) => set({ status }),
  setOffer: (offer) => set({ offer }),
  setRequired: (required) => set({ required, offer: null }),
  dismiss: () => set((s) => ({ offer: null, dismissedVersion: s.offer?.versionCode ?? s.dismissedVersion })),
  setReady: (readyUri) => set({ readyUri, status: readyUri ? 'ready' : 'idle' }),
  markChecked: (lastCheckAt) => set({ lastCheckAt })
}))
