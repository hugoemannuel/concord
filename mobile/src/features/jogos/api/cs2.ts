// Cópia do desktop (frontend/src/renderer/src/features/cs2/api/cs2.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** Backend: internal/cs2 (docs/adr/0104). Conta de CS2 pela FACEIT, sem login. */
export interface CS2AccountView {
  /** O servidor tem a chave da FACEIT (sem ela, a parte do CS2 some). */
  enabled: boolean
  linked: boolean
  /** O nickname na FACEIT, como a FACEIT devolveu. */
  nickname: string
}

export function fetchCS2Account(): Promise<CS2AccountView> {
  return request<CS2AccountView>('/cs2/conta')
}

export function saveCS2Account(nickname: string): Promise<CS2AccountView> {
  return request<CS2AccountView>('/cs2/conta', {
    method: 'PUT',
    body: JSON.stringify({ nickname })
  })
}

export function deleteCS2Account(): Promise<CS2AccountView> {
  return request<CS2AccountView>('/cs2/conta', { method: 'DELETE' })
}
