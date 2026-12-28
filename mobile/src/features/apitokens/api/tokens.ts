// Cópia do desktop (frontend/src/renderer/src/features/apitokens/api/tokens.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** Uma permissão e a frase dela (vem do servidor: internal/apicredential/scopes.go). */
export interface Permission {
  id: string
  summary: string
}

/** Backend: internal/apicredential. Token pessoal: age pela conta, com as permissões marcadas. */
export interface PersonalToken {
  id: string
  name: string
  scopes: string[]
  created_at: string
  last_used_at?: string
  /** Ausente = não vence. */
  expires_at?: string
}

export interface TokensView {
  tokens: PersonalToken[]
  scopes: Permission[]
  max: number
}

export interface NewTokenInput {
  name: string
  scopes: string[]
  /** 0 = não vence. */
  expires_in_days: number
}

export function fetchTokens(): Promise<TokensView> {
  return request<TokensView>('/tokens')
}

/** O `token` só existe nesta resposta: o servidor guarda apenas o resumo dele. */
export function createToken(
  input: NewTokenInput
): Promise<{ token: string; credential: PersonalToken }> {
  return request<{ token: string; credential: PersonalToken }>('/tokens', {
    method: 'POST',
    body: JSON.stringify(input)
  })
}

export function deleteToken(id: string): Promise<void> {
  return request<void>(`/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
