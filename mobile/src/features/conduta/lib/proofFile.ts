// O fetchProof do desktop (conduta/api/conduta.ts): não há endereço público da prova, então ela é baixada com o
// token para o cache do app e apagada quando sai da tela.
import { Directory, File, Paths } from 'expo-file-system'
import { refreshSession } from '../../../shared/api/client'
import { session } from '../../../shared/api/session'
import { API_BASE_URL } from '../../../shared/lib/config'
import { newUuid } from '../../../shared/lib/uuid'
import { proofPath } from '../api/conduta'

export interface LocalProof {
  uri: string
  /** Apaga a cópia do aparelho. */
  discard: () => void
}

/** O downloadFileAsync só conta o status no texto do erro. */
const unauthorized = (err: unknown): boolean => err instanceof Error && /\b401\b/.test(err.message)

async function download(url: string): Promise<LocalProof> {
  const token = session().tokens().accessToken
  const folder = new Directory(Paths.cache, 'provas')
  folder.create({ intermediates: true, idempotent: true })
  const target = new File(folder, newUuid())
  const discard = (): void => {
    if (target.exists) target.delete()
  }
  try {
    await File.downloadFileAsync(url, target, { headers: token ? { Authorization: `Bearer ${token}` } : {}, idempotent: true })
  } catch (err) {
    discard()
    throw err
  }
  return { uri: target.uri, discard }
}

/** Baixa a imagem de prova; token vencido renova e tenta uma vez de novo. */
export async function fetchProof(serverId: string, proofId: string): Promise<LocalProof> {
  const url = `${API_BASE_URL}${proofPath(serverId, proofId)}`
  const failed = session().tokens().accessToken
  try {
    return await download(url)
  } catch (err) {
    if (unauthorized(err) && (await refreshSession(failed)) === 'ok') return download(url)
    throw err
  }
}
