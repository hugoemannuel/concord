import { API_BASE_URL } from '../lib/config'
import { ApiError, refreshSession } from './client'
import { session } from './session'

export interface UploadOptions {
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

/** Um arquivo do aparelho a enviar (o React Native lê direto do disco pela `uri`). */
export interface UploadFile {
  uri: string
  name: string
  mimeType: string
  /** Quadro parado de um GIF: vai junto, e as listas mostram ele. */
  still?: UploadFile
}

/** Um arquivo e o nome do campo dele no formulário. */
export interface UploadPart {
  field: string
  file: UploadFile
}

/** Mensagem por status quando o servidor não manda a dele. */
export type UploadErrors = Record<number, string>

/**
 * Envia um arquivo (multipart) com `XMLHttpRequest`: o fetch não dá progresso de envio e arquivos grandes
 * passam do limite de tempo do `request`. `fields` vão antes do arquivo (o backend aceita qualquer ordem).
 * Se o token venceu (401), renova a sessão e tenta uma vez de novo.
 */
export function uploadFile<T>(path: string, file: UploadFile, fields: Record<string, string> = {}, opts: UploadOptions = {}, errors: UploadErrors = {}): Promise<T> {
  const still = file.still ? [{ field: 'static', file: file.still }] : []
  return uploadParts<T>(path, [{ field: 'file', file }, ...still], fields, opts, errors)
}

/** O mesmo envio com vários arquivos (ou nenhum), cada um no seu campo (ex.: as provas da má conduta). */
export async function uploadParts<T>(path: string, parts: UploadPart[], fields: Record<string, string> = {}, opts: UploadOptions = {}, errors: UploadErrors = {}): Promise<T> {
  const token = session().tokens().accessToken
  try {
    return await send<T>(path, parts, fields, opts, errors, token)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && token && (await refreshSession(token)) === 'ok') {
      return send<T>(path, parts, fields, opts, errors, session().tokens().accessToken)
    }
    throw err
  }
}

/** No React Native o arquivo vai como { uri, name, type }. */
const filePart = (file: UploadFile): Blob => ({ uri: file.uri, name: file.name, type: file.mimeType || 'application/octet-stream' }) as unknown as Blob

/** O erro do envio: a mensagem do status, ou a do servidor, com o código dele. */
function uploadError(status: number, body: Record<string, unknown>, errors: UploadErrors): ApiError {
  const { error, code } = body as { error?: string; code?: string }
  return new ApiError(status, errors[status] ?? error ?? 'Upload failed', code, body)
}

function parseBody(text: string): Record<string, unknown> {
  try {
    const body: unknown = JSON.parse(text)
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    // corpo vazio ou que não é JSON
    return {}
  }
}

function send<T>(path: string, parts: UploadPart[], fields: Record<string, string>, { onProgress, signal }: UploadOptions, errors: UploadErrors, token: string | null): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiError(0, 'aborted'))

    const form = new FormData()
    for (const [name, value] of Object.entries(fields)) form.append(name, value)
    for (const { field, file } of parts) form.append(field, filePart(file))

    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}${path}`)
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    const onAbort = (): void => xhr.abort()
    signal?.addEventListener('abort', onAbort)
    const done = (): void => signal?.removeEventListener('abort', onAbort)

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total)
    })
    xhr.onload = () => {
      done()
      const body = parseBody(xhr.responseText)
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T)
      else reject(uploadError(xhr.status, body, errors))
    }
    xhr.onerror = () => {
      done()
      reject(new ApiError(0, 'Network error'))
    }
    xhr.onabort = () => {
      done()
      reject(new ApiError(0, 'aborted'))
    }
    xhr.send(form)
  })
}
