import type { ConductAction } from '../api/conduta'
import type { ConductDraft } from './conductForm'

export interface ModerateTarget {
  serverId: string
  userId: string
}

export interface ModerateDeps {
  /** Rotas de sempre (sem registro): o que o app antigo e o Android mandam. */
  ban: (serverId: string, userId: string, reason?: string) => Promise<void>
  kick: (serverId: string, userId: string) => Promise<void>
  /** Má conduta: bane ou expulsa e grava o registro com as provas. */
  report: (serverId: string, action: ConductAction, userId: string, reason: string, proofs: File[]) => Promise<unknown>
  /** Tira a pessoa da lista de membros na hora (a rota de registro não passa pelo serverStore). */
  removeMember: (serverId: string, userId: string) => void
}

/** Bane ou expulsa conforme o motivo escolhido. */
export async function moderate(
  action: ConductAction,
  target: ModerateTarget,
  draft: ConductDraft,
  deps: ModerateDeps
): Promise<void> {
  const reason = draft.reason.trim()
  if (draft.kind === 'conduct') {
    await deps.report(target.serverId, action, target.userId, reason, draft.proofs)
    deps.removeMember(target.serverId, target.userId)
    return
  }
  if (action === 'ban') await deps.ban(target.serverId, target.userId, reason)
  else await deps.kick(target.serverId, target.userId)
}
