// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/api/messagePurge.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import { scopeQuery, type PurgeScope } from '../lib/purgeScope'

// Apagar as próprias mensagens em lote (Configurações → Privacidade → Histórico).

export interface PurgeTarget {
  id: string
  name: string
  icon_url: string | null
  /** A pessoa saiu do servidor. */
  left?: boolean
  is_group?: boolean
}

export interface PurgeTargets {
  servers: PurgeTarget[]
  dms: PurgeTarget[]
}

/** Total some depois de um reinício do servidor. */
export interface PurgeProgress {
  remaining: number
  total?: number
}

const BASE = '/users/me/message-purge'

export const getPurgeTargets = (): Promise<PurgeTargets> => request<PurgeTargets>(`${BASE}/targets`)

export async function countPurge(scope: PurgeScope): Promise<number> {
  const res = await request<{ count: number }>(`${BASE}/count?${scopeQuery(scope)}`)
  return res.count
}

/** 202 {total}; senha errada, alcance vazio e limpeza em andamento vêm como erro. */
export async function startPurge(scope: PurgeScope, password: string): Promise<number> {
  const res = await request<{ total: number }>(BASE, {
    method: 'POST',
    body: JSON.stringify({ where: scope.where, target_id: scope.targetId ?? '', since: scope.since, password, confirm: true })
  })
  return res.total
}

export const getPurgeProgress = (): Promise<PurgeProgress> => request<PurgeProgress>(`${BASE}/progress`)
