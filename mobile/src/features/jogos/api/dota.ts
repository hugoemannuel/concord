// Cópia do desktop (frontend/src/renderer/src/features/dota/api/dota.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** Backend: internal/dota (docs/adr/0104). Conta do Dota 2 informada, sem login da Steam. */
export interface DotaAccountView {
  /** O servidor tem a OpenDota ligada (desligada, a parte do Dota some). */
  enabled: boolean
  linked: boolean
  /** O Friend ID (account_id de 32 bits); 0 sem conta. */
  account_id: number
  /** O nome na Steam quando vinculou. */
  name: string
}

export function fetchDotaAccount(): Promise<DotaAccountView> {
  return request<DotaAccountView>('/dota/conta')
}

/** id: o Friend ID ou o SteamID64, só números. */
export function saveDotaAccount(id: string): Promise<DotaAccountView> {
  return request<DotaAccountView>('/dota/conta', { method: 'PUT', body: JSON.stringify({ id }) })
}

export function deleteDotaAccount(): Promise<DotaAccountView> {
  return request<DotaAccountView>('/dota/conta', { method: 'DELETE' })
}
