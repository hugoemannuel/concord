// Figurinhas e emojis que vão por cima da foto: o arquivo vira uma imagem parada pronta para o canvas.
import { emojiFileUrl } from '../../emojis/api/emojis'
import { splitCustomEmojis } from '../../emojis/lib/emojiToken'
import { stickerFileUrl, type ServerSticker } from '../../chat/api/stickers'
import { ensureMediaToken, invalidateMediaToken } from '../../chat/store/mediaToken'
import type { Picture } from './layers'

export interface PickedPicture {
  picture: Picture
  /** Nome para o leitor de tela. */
  label: string
}

export interface PictureDeps {
  token: () => Promise<string>
  invalidate: (used: string) => void
  fetch: (url: string, init: RequestInit) => Promise<Response>
  decode: (file: Blob) => Promise<Picture>
  drawGlyph: (emoji: string) => Promise<Picture>
}

const EMOJI_PX = 512

/** O emoji comum, desenhado grande com a fonte de emojis do sistema. */
async function drawGlyph(emoji: string): Promise<Picture> {
  const canvas = document.createElement('canvas')
  canvas.width = EMOJI_PX
  canvas.height = EMOJI_PX
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas indisponível')
  ctx.font = `${EMOJI_PX * 0.78}px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(emoji, EMOJI_PX / 2, EMOJI_PX * 0.54)
  return createImageBitmap(canvas)
}

const DEFAULT_DEPS: PictureDeps = {
  token: () => ensureMediaToken(),
  invalidate: invalidateMediaToken,
  fetch: (url, init) => fetch(url, init),
  decode: (file) => createImageBitmap(file),
  drawGlyph
}

/** Baixa e abre a imagem (a animada, no primeiro quadro). Token vencido: pede outro e tenta mais uma vez. */
async function download(urlOf: (token: string) => string, deps: PictureDeps): Promise<Picture> {
  // Sem o cache: a cópia que o <img> guardou não tem o cabeçalho que deixa o app ler os pixels.
  const get = (token: string): Promise<Response> => deps.fetch(urlOf(token), { cache: 'no-store' })
  const token = await deps.token()
  let res = await get(token)
  if (res.status === 401) {
    deps.invalidate(token)
    res = await get(await deps.token())
  }
  if (!res.ok) throw new Error(`imagem indisponível (${res.status})`)
  return deps.decode(await res.blob())
}

export async function stickerPicture(sticker: ServerSticker, deps = DEFAULT_DEPS): Promise<PickedPicture> {
  return { picture: await download((token) => stickerFileUrl(sticker.id, token), deps), label: sticker.name }
}

/** O emoji como o seletor devolve: o próprio caractere ou `<:nome:id>` de um servidor. */
export async function emojiPicture(emoji: string, deps = DEFAULT_DEPS): Promise<PickedPicture> {
  const custom = splitCustomEmojis(emoji)[0]?.emoji
  if (!custom) return { picture: await deps.drawGlyph(emoji), label: emoji }
  return { picture: await download((token) => emojiFileUrl(custom.id, token), deps), label: custom.name }
}
