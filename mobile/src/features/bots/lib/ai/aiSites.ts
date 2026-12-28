// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/ai/aiSites.ts): mantenha os dois iguais.
export interface AiSite {
  id: 'claude' | 'chatgpt'
  name: string
  url: string
}

/** Onde colar o texto pronto. Ele não vai no endereço: vai na área de transferência. */
export const AI_SITES: AiSite[] = [
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' }
]
