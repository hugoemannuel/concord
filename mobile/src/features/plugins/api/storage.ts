// Cópia do desktop (frontend/src/renderer/src/features/plugins/api/storage.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** server: do servidor inteiro; me: só da pessoa. */
export type StorageScope = 'server' | 'me'

export interface StorageEntry {
  value: unknown
  /** 0 = ainda não existe. */
  version: number
}

export interface StorageSlot {
  serverId: string
  pluginId: string
  key: string
  scope: StorageScope
}

const path = ({ serverId, pluginId, key, scope }: StorageSlot): string =>
  `/servers/${serverId}/plugins/${pluginId}/storage/${encodeURIComponent(key)}?scope=${scope}`

export function readStorage(slot: StorageSlot): Promise<StorageEntry> {
  return request<StorageEntry>(path(slot))
}

/** `ifVersion`: recusa (storage_conflict) se o valor mudou desde aquela leitura. */
export function writeStorage(slot: StorageSlot, value: unknown, ifVersion?: number): Promise<{ version: number }> {
  return request<{ version: number }>(path(slot), {
    method: 'PUT',
    body: JSON.stringify({ value, if_version: ifVersion })
  })
}

export function deleteStorage(slot: StorageSlot): Promise<void> {
  return request<void>(path(slot), { method: 'DELETE' })
}
