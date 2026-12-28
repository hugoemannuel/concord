// Cópia do desktop (frontend/src/renderer/src/features/moderacao/lib/banForm.ts): mantenha os dois iguais.
import type { BanInput, OwnedServer, ServerAction, ServerChoice } from '../api/moderacao'

export interface BanDraft {
  reason: string
  /** Só os servidores em que o time mexeu; o resto fica como está. */
  choices: Record<string, { action: ServerAction; owner: string }>
  confirmed: boolean
}

export const choiceOf = (draft: BanDraft, id: string): { action: ServerAction; owner: string } =>
  draft.choices[id] ?? { action: 'manter', owner: '' }

/** Mudar qualquer destino desmarca a confirmação: ela vale para a lista que a pessoa leu. */
export function withChoice(draft: BanDraft, id: string, patch: Partial<{ action: ServerAction; owner: string }>): BanDraft {
  return { ...draft, confirmed: false, choices: { ...draft.choices, [id]: { ...choiceOf(draft, id), ...patch } } }
}

export const serversToDelete = (draft: BanDraft, servers: OwnedServer[]): OwnedServer[] =>
  servers.filter((s) => choiceOf(draft, s.id).action === 'apagar')

export function banError(draft: BanDraft, servers: OwnedServer[]): string | null {
  if (!draft.reason.trim()) return 'Escreva o motivo.'
  const missing = servers.find((s) => choiceOf(draft, s.id).action === 'passar' && !choiceOf(draft, s.id).owner)
  if (missing) return `Escolha o novo dono de ${missing.name}.`
  if (serversToDelete(draft, servers).length > 0 && !draft.confirmed) return 'Confirme que quer apagar o servidor de vez.'
  return null
}

export function banInput(draft: BanDraft, servers: OwnedServer[]): BanInput {
  const choices = servers.map((s): ServerChoice => {
    const { action, owner } = choiceOf(draft, s.id)
    return { server_id: s.id, action, new_owner_id: action === 'passar' ? owner : '' }
  })
  return { reason: draft.reason.trim(), servers: choices, confirm_delete: draft.confirmed }
}

export const membersLabel = (members: number): string => (members <= 1 ? 'Só a pessoa dentro' : `${members} membros`)
