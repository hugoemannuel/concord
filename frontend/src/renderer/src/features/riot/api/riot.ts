import { request } from '../../../shared/api/client'

/** Backend: internal/riot (docs/adr/0081). Conta da Riot informada, sem login da Riot. */
export interface RiotAccountView {
  /** O servidor tem chave da Riot (sem ela, a seção some). */
  enabled: boolean
  linked: boolean
  riot_id: string
  platform: string
  platforms: string[]
}

export function fetchRiotAccount(): Promise<RiotAccountView> {
  return request<RiotAccountView>('/riot/conta')
}

export function saveRiotAccount(riotId: string, platform: string): Promise<RiotAccountView> {
  return request<RiotAccountView>('/riot/conta', {
    method: 'PUT',
    body: JSON.stringify({ riot_id: riotId, platform })
  })
}

export function deleteRiotAccount(): Promise<RiotAccountView> {
  return request<RiotAccountView>('/riot/conta', { method: 'DELETE' })
}
