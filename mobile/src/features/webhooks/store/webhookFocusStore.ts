// Cópia do desktop (frontend/src/renderer/src/features/webhooks/store/webhookFocusStore.ts): mantenha os dois iguais.
import { create } from 'zustand'

/** O canal de onde a pessoa abriu os webhooks (Editar canal): a lista mostra só os dele. */
interface WebhookFocusState {
  channelId: string | null
  focus: (channelId: string) => void
  clear: () => void
}

export const useWebhookFocusStore = create<WebhookFocusState>()((set) => ({
  channelId: null,
  focus: (channelId) => set({ channelId }),
  clear: () => set({ channelId: null })
}))
