// Figurinhas e emojis que vão por cima da foto: o arquivo vira uma imagem parada pronta para o Skia.
import { Skia, TextAlign } from '@shopify/react-native-skia'
import { API_BASE_URL } from '../../../shared/lib/config'
import type { ServerSticker } from '../../chat/api/stickers'
import { stickerFileUrl } from '../../chat/lib/attachments'
import { emojiFileUrl } from '../../chat/lib/emojiToken'
import { ensureMediaToken, invalidateMediaToken } from '../../chat/store/mediaToken'
import type { PickerEmoji } from '../../emojis/lib/customEmoji'
import type { Picture } from './layers'

export interface PickedPicture {
  picture: Picture
  /** Nome para o leitor de tela. */
  label: string
}

const EMOJI_PX = 512

/** O emoji comum, desenhado grande com a fonte de emojis do Android. */
function glyphPicture(emoji: string): Picture {
  const surface = Skia.Surface.Make(EMOJI_PX, EMOJI_PX)
  if (!surface) throw new Error('sem memória para o emoji')
  const paragraph = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }).pushStyle({ fontSize: EMOJI_PX * 0.75 }).addText(emoji).build()
  paragraph.layout(EMOJI_PX)
  paragraph.paint(surface.getCanvas(), 0, (EMOJI_PX - paragraph.getHeight()) / 2)
  return surface.makeImageSnapshot()
}

/** Baixa e abre a imagem (a animada, no primeiro quadro). Token vencido: pede outro e tenta mais uma vez. */
async function download(urlOf: (token: string) => string): Promise<Picture> {
  const token = await ensureMediaToken()
  let res = await fetch(urlOf(token))
  if (res.status === 401) {
    invalidateMediaToken(token)
    res = await fetch(urlOf(await ensureMediaToken()))
  }
  if (!res.ok) throw new Error(`imagem indisponível (${res.status})`)
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(await res.arrayBuffer())))
  if (!image) throw new Error('imagem que não abre')
  return image
}

export async function stickerPicture(sticker: ServerSticker): Promise<PickedPicture> {
  return { picture: await download((token) => stickerFileUrl(API_BASE_URL, sticker.id, token)), label: sticker.name }
}

export async function customEmojiPicture(emoji: PickerEmoji): Promise<PickedPicture> {
  return { picture: await download((token) => emojiFileUrl(API_BASE_URL, emoji.id, token)), label: emoji.name }
}

export async function emojiPicture(emoji: string): Promise<PickedPicture> {
  return { picture: glyphPicture(emoji), label: emoji }
}
