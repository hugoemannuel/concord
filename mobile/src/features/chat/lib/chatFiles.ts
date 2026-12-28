import * as Clipboard from 'expo-clipboard'
import { Directory, File, Paths } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import { shareAsync } from 'expo-sharing'
import { withMediaUrl } from '../api/mediaFile'
import type { Attachment } from '../api/messages'
import { baseMime } from './attachments'

/** Um arquivo da conversa: um anexo (pelo id) ou uma imagem com endereço próprio (`src`). */
export interface ChatFile {
  id: string
  filename: string
  mimeType: string
  sizeBytes?: number
  src?: string
}

export const attachmentFile = (a: Attachment): ChatFile => ({
  id: a.id,
  filename: a.filename,
  mimeType: baseMime(a.content_type),
  sizeBytes: a.size_bytes
})

/** Nome que vale como arquivo no Android: sem barra nem os outros caracteres proibidos. */
export const safeFilename = (name: string): string => name.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '') || 'arquivo'

/** Baixa para `dest`; um token vencido é trocado por outro uma vez. */
async function download(file: ChatFile, dest: File): Promise<void> {
  const fetchTo = (url: string): Promise<Error | null> =>
    File.downloadFileAsync(url, dest, { idempotent: true }).then(
      () => null,
      (err: Error) => err
    )
  const failure = file.src ? await fetchTo(file.src) : await withMediaUrl(file.id, fetchTo, (err) => err !== null)
  if (failure) throw failure
}

/**
 * O arquivo baixado no cache do app, com o nome original. Já baixado por inteiro (o tamanho confere) é
 * reaproveitado; um download cortado, não.
 */
export async function cachedChatFile(file: ChatFile): Promise<File> {
  const folder = new Directory(Paths.cache, 'conversa', safeFilename(file.id))
  folder.create({ intermediates: true, idempotent: true })
  const dest = new File(folder, safeFilename(file.filename))
  if (!(dest.exists && file.sizeBytes !== undefined && dest.size === file.sizeBytes)) await download(file, dest)
  return dest
}

/** Abre no app do aparelho que lê esse tipo; false = nenhum app abre. */
export async function openChatFile(file: ChatFile): Promise<boolean> {
  const local = await cachedChatFile(file)
  const options = { mimeType: file.mimeType }
  if (!(await local.canPreview(options))) return false
  await local.preview({ ...options, title: file.filename })
  return true
}

/** Folha de compartilhar do sistema. */
export async function shareChatFile(file: ChatFile): Promise<void> {
  const local = await cachedChatFile(file)
  await shareAsync(local.uri, { mimeType: file.mimeType })
}

/** Copia a imagem (o Android guarda o PNG dela). */
export async function copyChatImage(file: ChatFile): Promise<void> {
  const local = await cachedChatFile(file)
  await Clipboard.setImageAsync(await local.base64())
}

/** O Android pergunta onde guardar (Downloads vem primeiro), com o nome já escrito; false = a pessoa desistiu. */
export async function saveChatFile(file: ChatFile): Promise<boolean> {
  const local = await cachedChatFile(file)
  const chosen = await startActivityAsync('android.intent.action.CREATE_DOCUMENT', {
    type: file.mimeType,
    category: 'android.intent.category.OPENABLE',
    extra: { 'android.intent.extra.TITLE': safeFilename(file.filename) }
  })
  if (!chosen.data) return false
  await new File(chosen.data).write(await local.bytes())
  return true
}
