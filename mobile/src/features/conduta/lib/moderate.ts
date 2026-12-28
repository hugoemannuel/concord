// Cópia do desktop (frontend/src/renderer/src/features/conduta/lib/moderate.ts): mantenha os dois iguais.
import type { ConductAction } from '../api/conduta'
import type { ConductDraft, ProofImage } from './conductForm'

export interface ModerateTarget {
  serverId: string
  userId: string
}

export interface ModerateDeps {
  /** Rotas de sempre (sem registro). */
  ban: (serverId: string, userId: string, reason?: string) => Promise<void>
  kick: (serverId: string, userId: string) => Promise<void>
  /** Má conduta: bane ou expulsa e grava o registro com as provas. */
  report: (serverId: string, action: ConductAction, userId: string, reason: string, proofs: ProofImage[]) => Promise<unknown>
  /** Tira a pessoa da lista de membros na hora (a rota de registro não passa por ela). */
  removeMember: (serverId: string, userId: string) => void
}

/** O servidor tirou a pessoa, mas não gravou o registro (ela saiu do mesmo jeito). */
function leftWithoutRecord(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { code?: unknown }).code === 'record_not_saved'
}

async function report(action: ConductAction, target: ModerateTarget, draft: ConductDraft, deps: ModerateDeps): Promise<void> {
  try {
    await deps.report(target.serverId, action, target.userId, draft.reason.trim(), draft.proofs)
  } catch (err) {
    if (leftWithoutRecord(err)) deps.removeMember(target.serverId, target.userId)
    throw err
  }
  deps.removeMember(target.serverId, target.userId)
}

/** Bane ou expulsa conforme o motivo escolhido. */
export async function moderate(
  action: ConductAction,
  target: ModerateTarget,
  draft: ConductDraft,
  deps: ModerateDeps
): Promise<void> {
  if (draft.kind === 'conduct') return report(action, target, draft, deps)
  if (action === 'ban') await deps.ban(target.serverId, target.userId, draft.reason.trim())
  else await deps.kick(target.serverId, target.userId)
}
