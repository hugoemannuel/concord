import type { RetroStory } from '../api/retrospectiva'

// A Retrospectiva dentro do app Android (docs/adr/0133): o app escreve o pedido em window.__RETRO__ antes de a
// página carregar e recebe por ReactNativeWebView o que só ele sabe fazer (fechar, salvar, copiar, compartilhar).

export interface EmbedRequest {
  story: RetroStory
  year: number
  /** Áreas do sistema (barra de status e de gestos), em px. */
  insets: { top: number; bottom: number }
  /** A arte do badge mais raro, já em data URI. */
  badge: string | null
  /** A imagem da reação preferida, quando ela é um emoji de servidor. */
  emoji: string | null
}

export type HostAction = 'save' | 'copy' | 'share'

declare global {
  interface Window {
    __RETRO__?: EmbedRequest
    /** O app responde aqui: deu certo ou não. Sem resposta = a pessoa desistiu. */
    __retroReply?: (id: number, ok: boolean) => void
    ReactNativeWebView?: { postMessage(message: string): void }
  }
}

const waiting = new Map<number, (ok: boolean) => void>()
let lastId = 0

const post = (message: object): void => window.ReactNativeWebView?.postMessage(JSON.stringify(message))

export const closeEmbed = (): void => post({ type: 'close' })

/** Pede ao app que faça algo com a imagem (PNG em base64) e espera a resposta dele. */
export function askHost(type: HostAction, png: string): Promise<void> {
  const id = ++lastId
  window.__retroReply = (reply, ok) => {
    waiting.get(reply)?.(ok)
    waiting.delete(reply)
  }
  return new Promise((resolve, reject) => {
    waiting.set(id, (ok) => (ok ? resolve() : reject(new Error('O app não conseguiu'))))
    post({ type, id, png })
  })
}
