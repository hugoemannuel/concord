import { API_BASE_URL } from '../../../shared/lib/config'
import { mediaFileUrl } from '../lib/attachments'
import { ensureMediaToken, invalidateMediaToken } from '../store/mediaToken'

export interface MediaFileDeps {
  baseUrl: string
  token: () => Promise<string>
  invalidate: (usedToken: string) => void
  fetch: (url: string, init: RequestInit) => Promise<Response>
}

const DEFAULT_DEPS: MediaFileDeps = {
  baseUrl: API_BASE_URL,
  token: () => ensureMediaToken(),
  invalidate: invalidateMediaToken,
  fetch: (url, init) => fetch(url, init)
}

async function fetchWithToken(
  attachmentId: string,
  init: RequestInit,
  deps: MediaFileDeps
): Promise<{ res: Response; token: string; url: string }> {
  const token = await deps.token()
  const url = mediaFileUrl(deps.baseUrl, attachmentId, token)
  return { res: await deps.fetch(url, init), token, url }
}

/** O pedido com o token atual e, se ele venceu (401), mais um com outro. */
async function withFreshToken(
  attachmentId: string,
  init: RequestInit,
  deps: MediaFileDeps
): Promise<{ res: Response; url: string }> {
  const first = await fetchWithToken(attachmentId, init, deps)
  if (first.res.status !== 401) return first
  deps.invalidate(first.token)
  return fetchWithToken(attachmentId, init, deps)
}

/** Endereço para baixar o anexo, com um token que o servidor acabou de aceitar (pede só 1 byte). */
export async function freshMediaUrl(attachmentId: string, deps: MediaFileDeps = DEFAULT_DEPS): Promise<string> {
  const { res, url } = await withFreshToken(attachmentId, { headers: { Range: 'bytes=0-0' } }, deps)
  if (!res.ok) throw new Error(`arquivo indisponível (${res.status})`)
  return url
}

/**
 * Busca o arquivo de um anexo com o token de mídia (dentro do app: o token
 * não sai para o navegador de fora). Token vencido (401): pede outro e tenta
 * uma vez.
 */
export async function fetchMediaFile(
  attachmentId: string,
  init: RequestInit = {},
  deps: MediaFileDeps = DEFAULT_DEPS
): Promise<Response> {
  return (await withFreshToken(attachmentId, init, deps)).res
}
