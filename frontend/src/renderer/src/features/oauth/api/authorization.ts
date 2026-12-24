import { request } from '../../../shared/api/client'
import type { AuthorizeRequest } from '../lib/authorizeRequest'

/** Backend: internal/oauth (docs/adr/0135). O pedido de um programa para usar a conta. */
export interface Permission {
  id: string
  summary: string
}

export interface Proposal {
  client: {
    /** O nome que o programa disse ter. */
    name: string
    /** O domínio conferido; vazio = ninguém garante quem é. */
    host: string
  }
  redirect: { host: string; kind: 'web' | 'loopback' | 'app' }
  scopes: Permission[]
}

export function describeAuthorization(req: AuthorizeRequest): Promise<Proposal> {
  return request<Proposal>('/oauth/authorization', { method: 'POST', body: JSON.stringify(req) })
}

export function decideAuthorization(
  req: AuthorizeRequest,
  approve: boolean,
  granted: string[]
): Promise<{ redirect_to: string }> {
  return request<{ redirect_to: string }>('/oauth/authorization/decision', {
    method: 'POST',
    body: JSON.stringify({ ...req, approve, granted })
  })
}
