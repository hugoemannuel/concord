// Cópia do desktop (frontend/src/renderer/src/features/apitokens/lib/tokenDraft.ts): mantenha os dois iguais.
import { requestedAgo } from '../../joinrequests/lib/requestedAgo'

export interface TokenDraft {
  name: string
  scopes: string[]
  expiresInDays: number
}

/** O mesmo limite do servidor (backend/internal/apicredential). */
export const MAX_TOKEN_NAME = 64

export const EXPIRY_OPTIONS = [
  { value: 7, label: '7 dias' },
  { value: 30, label: '30 dias' },
  { value: 90, label: '90 dias' },
  { value: 365, label: '1 ano' },
  { value: 0, label: 'Não vence' }
] as const

export const EMPTY_DRAFT: TokenDraft = { name: '', scopes: [], expiresInDays: 90 }

export interface TokenDraftErrors {
  name: string | null
  scopes: string | null
}

function nameError(name: string): string | null {
  const letters = [...name.trim()].length
  if (letters === 0) return 'Dê um nome ao token.'
  return letters > MAX_TOKEN_NAME ? `Use até ${MAX_TOKEN_NAME} letras.` : null
}

export function tokenDraftErrors(draft: TokenDraft): TokenDraftErrors {
  return {
    name: nameError(draft.name),
    scopes: draft.scopes.length > 0 ? null : 'Marque pelo menos uma permissão.'
  }
}

export function hasTokenErrors(errors: TokenDraftErrors): boolean {
  return errors.name !== null || errors.scopes !== null
}

export function usedLabel(lastUsedAt: string | undefined, now: number): string {
  return lastUsedAt ? `Usado ${requestedAgo(lastUsedAt, now)}` : 'Nunca usado'
}
