// Cópia do desktop (frontend/src/renderer/src/shared/api/byIds.ts): mantenha os dois iguais.
import { ApiError, request } from './client'

/** Até quantos ids vão na URL: ela fica em torno de 6 KB, abaixo do limite comum dos proxies (8 KB). */
export const IDS_PER_REQUEST = 150

type ById<T> = Record<string, T>

/** Vários GET de IDS_PER_REQUEST ids, com as respostas juntas. */
async function inChunks<T>(path: string, ids: string[]): Promise<ById<T>> {
  const asks: Promise<ById<T>>[] = []
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
    const part = ids.slice(i, i + IDS_PER_REQUEST).join(',')
    asks.push(request<ById<T>>(`${path}?ids=${encodeURIComponent(part)}`))
  }
  return Object.assign({}, ...(await Promise.all(asks))) as ById<T>
}

/** O servidor ainda não conhece o POST (versão antiga). */
const isUnknownRoute = (err: unknown): boolean => err instanceof ApiError && (err.status === 404 || err.status === 405)

/**
 * Pede path para muitos ids: um valor por id. Poucos vão na URL; os de um servidor com
 * centenas de pessoas vão no corpo de um POST só (ou em pedaços, num servidor antigo).
 */
export async function requestByIds<T>(path: string, ids: string[]): Promise<ById<T>> {
  const unique = Array.from(new Set(ids.filter(Boolean)))
  if (unique.length <= IDS_PER_REQUEST) return inChunks(path, unique)
  try {
    return await request<ById<T>>(path, { method: 'POST', body: JSON.stringify({ ids: unique }) })
  } catch (err) {
    if (!isUnknownRoute(err)) throw err
    return inChunks(path, unique)
  }
}
