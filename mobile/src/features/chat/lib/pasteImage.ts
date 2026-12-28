import * as Clipboard from 'expo-clipboard'
import type { PickedFile } from './attachments'
import { pastedImageFile } from './deviceFile'

/** Há uma imagem copiada para colar? */
export const hasCopiedImage = (): Promise<boolean> => Clipboard.hasImageAsync().catch(() => false)

/** A imagem copiada em outro app, como anexo. */
export async function pasteImage(): Promise<PickedFile[]> {
  const image = await Clipboard.getImageAsync({ format: 'png' })
  return image ? [pastedImageFile(image.data, image.size.width, image.size.height)] : []
}
