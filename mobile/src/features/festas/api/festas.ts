import { request } from '../../../shared/api/client'
import { parseFestas, type FestaList } from '../lib/agenda'

/** Backend: internal/festa (ADR 0123). */
export async function fetchFestas(): Promise<FestaList> {
  const raw = await request<unknown>('/festas')
  return parseFestas(raw, Date.now())
}

/** Marca como vista; true só na primeira vez da conta (outro aparelho pode ter mostrado antes). */
export async function markFestaSeen(id: string): Promise<boolean> {
  const res = await request<{ first?: unknown }>(`/festas/${encodeURIComponent(id)}/vista`, {
    method: 'POST'
  })
  return res?.first === true
}
