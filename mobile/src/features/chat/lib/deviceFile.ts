import { File, Paths } from 'expo-file-system'
import type { PickedFile } from './attachments'

/** Escreve um arquivo temporário do aparelho. Na hora (e não em segundo plano): o tamanho dele é lido logo em seguida. */
function cacheFile(name: string, content: string, encoding: 'utf8' | 'base64'): File {
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  file.writeSync(content, { encoding })
  return file
}

/** Guarda o texto num arquivo message.txt do aparelho, pronto para anexar (como o colar do desktop). */
export function messageTextFile(text: string): PickedFile {
  const file = cacheFile(`message-${Date.now()}.txt`, text, 'utf8')
  return { uri: file.uri, name: 'message.txt', mimeType: 'text/plain', size: file.size ?? 0 }
}

/** Guarda a imagem copiada (`data:image/png;base64,...`) num arquivo, pronta para anexar. */
export function pastedImageFile(data: string, width: number, height: number): PickedFile {
  const file = cacheFile(`colada-${Date.now()}.png`, data.slice(data.indexOf(',') + 1), 'base64')
  return { uri: file.uri, name: 'imagem.png', mimeType: 'image/png', size: file.size ?? 0, width, height }
}
