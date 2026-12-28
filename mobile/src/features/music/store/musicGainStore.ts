import { create } from 'zustand'

/** O quanto da música do Maestro sai agora (1 = tudo): baixa enquanto alguém fala (lib/musicDucking). */
export const useMusicGainStore = create<{ gain: number }>()(() => ({ gain: 1 }))
