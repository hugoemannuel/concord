import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { MIC_PROCESSING_DEFAULTS, type MicProcessing } from '../../call/lib/micProcessing'

// Configurações > Voz e áudio: o tratamento do microfone, salvo só neste aparelho (como no Discord). A chamada
// aplica na hora (call/lib/voiceProcessingSync).
const KEY = 'salinha-voice-processing'

interface VoiceProcessingState extends MicProcessing {
  hydrate: () => Promise<void>
  set: (key: keyof MicProcessing, value: boolean) => Promise<void>
}

/** Só `false` desliga: ausente ou estranho fica no padrão (ligado). */
const flag = (value: unknown): boolean => value !== false

async function load(): Promise<MicProcessing> {
  try {
    const data = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as Record<string, unknown> | null
    return { noiseSuppression: flag(data?.noiseSuppression), echoCancellation: flag(data?.echoCancellation), autoGainControl: flag(data?.autoGainControl) }
  } catch {
    return MIC_PROCESSING_DEFAULTS
  }
}

export const useVoiceProcessingStore = create<VoiceProcessingState>()((set, get) => ({
  ...MIC_PROCESSING_DEFAULTS,
  hydrate: async () => set(await load()),
  set: async (key, value) => {
    set({ [key]: value })
    const { noiseSuppression, echoCancellation, autoGainControl } = get()
    // Sem Keystore a escolha só vale até fechar o app.
    await SecureStore.setItemAsync(KEY, JSON.stringify({ noiseSuppression, echoCancellation, autoGainControl })).catch(() => undefined)
  }
}))
