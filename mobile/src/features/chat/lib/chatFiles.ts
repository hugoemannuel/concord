import * as Clipboard from 'expo-clipboard'
import { Directory, File, FileMode, Paths } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import { shareAsync } from 'expo-sharing'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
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
  sizeBytes: a.size_bytes,
  // Comentário de proposta: arquivo público, com endereço próprio.
  ...(a.url ? { src: mediaSrc(a.url) ?? undefined } : {})
})

const EXTENSION_MIME: Record<string, string> = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' }

/** Imagem com endereço próprio (cartão de bot): o tipo sai da extensão; sem ela, conta como JPEG. */
export function remoteImage(src: string, label: string): ChatFile {
  const name = src.split(/[?#]/)[0].split('/').pop() ?? ''
  const extension = /\.([a-z]+)$/i.exec(name)?.[1].toLowerCase() ?? ''
  const known = extension in EXTENSION_MIME ? extension : 'jpg'
  return { id: name.slice(-80) || 'imagem', filename: `${label.slice(0, 80) || 'imagem'}.${known}`, mimeType: EXTENSION_MIME[known], src }
}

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

const COPY_CHUNK = 4 * 1024 * 1024

/** Copia aos pedaços: um arquivo de 100 MB inteiro na memória derruba o app. */
async function copyInChunks(from: File, to: File): Promise<void> {
  const source = from.open(FileMode.ReadOnly)
  try {
    const dest = to.open(FileMode.WriteOnly)
    try {
      for (let chunk = await source.readBytes(COPY_CHUNK); chunk.length > 0; chunk = await source.readBytes(COPY_CHUNK)) await dest.writeBytes(chunk)
    } finally {
      dest.close()
    }
  } finally {
    source.close()
  }
}

/** O Android pergunta onde guardar (Downloads vem primeiro), com o nome já escrito; false = a pessoa desistiu. */
export async function saveLocalFile(uri: string, filename: string, mimeType: string): Promise<boolean> {
  const chosen = await startActivityAsync('android.intent.action.CREATE_DOCUMENT', {
    type: mimeType,
    category: 'android.intent.category.OPENABLE',
    extra: { 'android.intent.extra.TITLE': safeFilename(filename) }
  })
  if (!chosen.data) return false
  await copyInChunks(new File(uri), new File(chosen.data))
  return true
}

/** Salva um arquivo da conversa onde a pessoa escolher; false = desistiu. */
export async function saveChatFile(file: ChatFile): Promise<boolean> {
  const local = await cachedChatFile(file)
  return saveLocalFile(local.uri, file.filename, file.mimeType)
}
