import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'

// "Mostrar o fundo dos servidores" (Configurações → Aparência): vale neste aparelho, como a escolha do tema.

const KEY = 'salinha.server-themes'

function load(): boolean {
  try {
    return SecureStore.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

interface ServerThemePrefState {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}

export const useServerThemePrefStore = create<ServerThemePrefState>()((set) => ({
  enabled: load(),
  setEnabled: (enabled) => {
    set({ enabled })
    SecureStore.setItemAsync(KEY, enabled ? 'on' : 'off').catch(() => undefined)
  }
}))
