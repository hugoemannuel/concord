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

export const fetchRiotAccount = (): Promise<RiotAccountView> => request<RiotAccountView>('/riot/conta')

export const saveRiotAccount = (riotId: string, platform: string): Promise<RiotAccountView> =>
  request<RiotAccountView>('/riot/conta', { method: 'PUT', body: JSON.stringify({ riot_id: riotId, platform }) })

export const deleteRiotAccount = (): Promise<RiotAccountView> => request<RiotAccountView>('/riot/conta', { method: 'DELETE' })
