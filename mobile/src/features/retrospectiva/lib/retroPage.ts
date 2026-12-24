import { API_BASE_URL } from '../../../shared/lib/config'
import { emojiFileUrl, reactionEmojiId } from '../../chat/lib/emojiToken'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import type { RetroStory } from '../api/retrospectiva'

// A página da Retrospectiva (docs/adr/0133) e o que o app e ela dizem um ao outro. O outro lado:
// frontend/src/renderer/src/features/retrospectiva/lib/embedHost.ts.

export interface PageRequest {
  story: RetroStory
  year: number
  insets: { top: number; bottom: number }
  badge: string | null
  emoji: string | null
}

export type ImageAction = 'save' | 'copy' | 'share'
export type PageMessage = { type: 'close' } | { type: ImageAction; id: number; png: string }

const ACTIONS: readonly string[] = ['save', 'copy', 'share']

/** O que a página mandou; null se não for um pedido conhecido. */
export function parsePageMessage(data: string): PageMessage | null {
  try {
    const message = JSON.parse(data) as { type?: string; id?: number; png?: string }
    if (message.type === 'close') return { type: 'close' }
    if (!ACTIONS.includes(message.type ?? '') || typeof message.id !== 'number' || !message.png) return null
    return { type: message.type as ImageAction, id: message.id, png: message.png }
  } catch {
    return null
  }
}

/** A página com o pedido já escrito no começo do <head>, antes do script dela (como na cena de nível, ADR 0083). */
export function retroHtml(html: string, request: PageRequest): string {
  const data = JSON.stringify(request).replace(/</g, '\\u003c')
  // Função no replace: um "$&" no texto da pessoa não pode virar comando de substituição.
  return html.replace('<head>', () => `<head><script>window.__RETRO__=${data};</script>`)
}

/** A resposta do app a um pedido da página. */
export const replyScript = (id: number, ok: boolean): string => `window.__retroReply&&window.__retroReply(${id},${ok});true;`

export function badgeImage(story: RetroStory, art: Record<string, string>): string | null {
  const rarest = story.badges?.rarest
  const image = rarest && art[`${rarest.category}-${Math.max(1, rarest.tier)}`]
  return image ? `data:image/webp;base64,${image}` : null
}

/** A imagem da reação preferida, se ela é um emoji de servidor (a página não tem a sessão para buscá-la). */
export async function emojiImage(story: RetroStory): Promise<string | null> {
  const id = reactionEmojiId(story.reactions?.favorite?.emoji ?? '')
  if (!id) return null
  const token = await ensureMediaToken().catch(() => null)
  return token && emojiFileUrl(API_BASE_URL, id, token)
}
