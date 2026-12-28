import { API_BASE_URL } from '../../../shared/lib/config'
import { mediaFileUrl } from '../lib/attachments'
import { ensureMediaToken, invalidateMediaToken } from '../store/mediaToken'

/**
 * Roda uma busca do arquivo do anexo com o token de mídia; se `refused` disser que o token venceu, pede outro e
 * tenta uma vez (o fetchMediaFile do desktop).
 */
export async function withMediaUrl<T>(attachmentId: string, run: (url: string) => Promise<T>, refused: (result: T) => boolean): Promise<T> {
  const token = await ensureMediaToken()
  const first = await run(mediaFileUrl(API_BASE_URL, attachmentId, token))
  if (!refused(first)) return first
  invalidateMediaToken(token)
  return run(mediaFileUrl(API_BASE_URL, attachmentId, await ensureMediaToken()))
}

/** Busca o arquivo de um anexo dentro do app (o token não sai para fora dele). */
export function fetchMediaFile(attachmentId: string, init: RequestInit = {}): Promise<Response> {
  return withMediaUrl(attachmentId, (url) => fetch(url, init), (res) => res.status === 401)
}
