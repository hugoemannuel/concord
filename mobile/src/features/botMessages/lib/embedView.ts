// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/embedView.ts): mantenha os dois iguais (aqui a API é sempre um endereço completo).
// O que o cartão de um embed desenha, já conferido: cor válida, links só
// http/https e imagem só do nosso servidor. O backend valida ao gravar; aqui é
// a segunda trava, e o que faz um servidor mais novo não derrubar a tela.
import { safeHref } from '../../chat/lib/linkify'
import { isRecord } from '../../../shared/lib/listGuards'
import { textOf } from './text'
import type { Embed, EmbedField, EmbedImage } from './types'

const MAX_EMBEDS = 10
const MAX_FIELDS = 25
/** Campos "em linha" lado a lado, como no Discord. */
const FIELDS_PER_ROW = 3

const HEX = /^#[0-9a-f]{6}$/i
const isRgb = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 0xffffff

/** Cor da faixa lateral, ou null para a neutra. */
export function embedColor(color: Embed['color']): string | null {
  if (typeof color === 'number' && isRgb(color)) return `#${color.toString(16).padStart(6, '0')}`
  return typeof color === 'string' && HEX.test(color) ? color : null
}

/**
 * Endereço da imagem, só se for do nosso servidor. Carregar de outra origem
 * contaria ao dono dela o IP de quem leu a mensagem.
 */
export function ownImageUrl(url: string | null | undefined, apiBase: string): string | null {
  if (typeof url !== 'string' || !url) return null
  try {
    const base = new URL(apiBase)
    const target = new URL(url, base)
    return target.origin === base.origin ? target.href : null
  } catch {
    return null
  }
}

export interface EmbedImageView {
  src: string
  width?: number
  height?: number
}

export interface EmbedView {
  title: string
  href: string | null
  description: string
  color: string | null
  timestamp: string | null
  author: { name: string; href: string | null; iconUrl: string | null } | null
  footer: { text: string; iconUrl: string | null } | null
  image: EmbedImageView | null
  thumbnail: EmbedImageView | null
  rows: EmbedField[][]
}

const hrefOf = (value: unknown): string | null => safeHref(textOf(value))

function imageView(image: EmbedImage | null | undefined, apiBase: string): EmbedImageView | null {
  const src = ownImageUrl(image?.proxy_url, apiBase)
  return src ? { src, width: image?.width, height: image?.height } : null
}

function authorView(author: Embed['author'], apiBase: string): EmbedView['author'] {
  const name = textOf(author?.name)
  if (!name) return null
  return { name, href: hrefOf(author?.url), iconUrl: ownImageUrl(author?.proxy_icon_url, apiBase) }
}

function footerView(footer: Embed['footer'], apiBase: string): EmbedView['footer'] {
  const text = textOf(footer?.text)
  return text ? { text, iconUrl: ownImageUrl(footer?.proxy_icon_url, apiBase) } : null
}

const validDate = (iso: unknown): string | null =>
  typeof iso === 'string' && !Number.isNaN(Date.parse(iso)) ? iso : null

const isField = (f: unknown): f is EmbedField =>
  isRecord(f) && Boolean(textOf(f.name) || textOf(f.value))

/** Fileiras de campos: até três "em linha" juntos; o resto, um por fileira. */
export function fieldRows(fields: EmbedField[] | null | undefined): EmbedField[][] {
  const rows: EmbedField[][] = []
  let open: EmbedField[] | null = null
  for (const field of (Array.isArray(fields) ? fields : []).filter(isField).slice(0, MAX_FIELDS)) {
    if (field.inline && open && open.length < FIELDS_PER_ROW) {
      open.push(field)
      continue
    }
    const row = [field]
    rows.push(row)
    open = field.inline ? row : null
  }
  return rows
}

function embedView(embed: Embed, apiBase: string): EmbedView {
  return {
    title: textOf(embed.title),
    href: hrefOf(embed.url),
    description: textOf(embed.description),
    color: embedColor(embed.color),
    timestamp: validDate(embed.timestamp),
    author: authorView(embed.author, apiBase),
    footer: footerView(embed.footer, apiBase),
    image: imageView(embed.image, apiBase),
    thumbnail: imageView(embed.thumbnail, apiBase),
    rows: fieldRows(embed.fields)
  }
}

const hasContent = (v: EmbedView): boolean =>
  Boolean(
    v.title || v.description || v.author || v.footer || v.image || v.thumbnail || v.rows.length
  )

/** Os cartões de uma mensagem; embed vazio ou fora do formato não entra. */
export function embedViews(embeds: Embed[] | null | undefined, apiBase: string): EmbedView[] {
  if (!Array.isArray(embeds)) return []
  return embeds
    .filter(isRecord)
    .slice(0, MAX_EMBEDS)
    .map((e) => embedView(e as Embed, apiBase))
    .filter(hasContent)
}
