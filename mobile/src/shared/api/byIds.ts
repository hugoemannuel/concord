// Cópia do desktop (frontend/src/renderer/src/shared/api/byIds.ts): mantenha os dois iguais.
import { request } from './client'

/** Ids por pedido: a URL fica em torno de 6 KB, abaixo do limite comum dos proxies (8 KB). */
export const IDS_PER_REQUEST = 150

/**
 * GET path?ids=a,b,c que responde um valor por id. Muitos ids (um servidor com
 * centenas de pessoas) viram vários pedidos, e as respostas voltam juntas.
 */
export async function requestByIds<T>(path: string, ids: string[]): Promise<Record<string, T>> {
  const unique = Array.from(new Set(ids.filter(Boolean)))
  const asks: Promise<Record<string, T>>[] = []
  for (let i = 0; i < unique.length; i += IDS_PER_REQUEST) {
    const part = unique.slice(i, i + IDS_PER_REQUEST).join(',')
    asks.push(request<Record<string, T>>(`${path}?ids=${encodeURIComponent(part)}`))
  }
  return Object.assign({}, ...(await Promise.all(asks))) as Record<string, T>
}
