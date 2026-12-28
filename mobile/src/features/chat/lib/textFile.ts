import { File, Paths } from 'expo-file-system'
import type { PickedFile } from './attachments'

/** Guarda o texto num arquivo message.txt do aparelho, pronto para anexar (como o colar do desktop). */
export function messageTextFile(text: string): PickedFile {
  const file = new File(Paths.cache, `message-${Date.now()}.txt`)
  file.create({ overwrite: true })
  file.write(text)
  return { uri: file.uri, name: 'message.txt', mimeType: 'text/plain', size: file.size }
}
