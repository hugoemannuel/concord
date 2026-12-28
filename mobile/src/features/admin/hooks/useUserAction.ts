import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { runUserAction } from '../api/admin'
import { performAction } from '../lib/performAction'
import type { UserActionKind } from '../lib/userActions'

interface UserActionRun {
  pending: UserActionKind | null
  /** O que deu errado; fica na folha de confirmação (o aviso do rodapé ficaria atrás dela). */
  failure: string | null
  clearFailure: () => void
  run: (kind: UserActionKind, reason?: string) => Promise<boolean>
}

/** Roda uma ação do painel na conta (lib/performAction) e, se deu certo, chama `onDone`. Uma ação por vez. */
export function useUserAction(userId: string, onDone: (kind: UserActionKind) => void): UserActionRun {
  const [pending, setPending] = useState<UserActionKind | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const run = async (kind: UserActionKind, reason = ''): Promise<boolean> => {
    if (pending !== null) return false
    setFailure(null)
    setPending(kind)
    const toast = { success: showToast, info: showToast, error: setFailure }
    const ok = await performAction(kind, userId, reason, { send: runUserAction, toast })
    setPending(null)
    if (ok) onDone(kind)
    return ok
  }

  return { pending, failure, clearFailure: () => setFailure(null), run }
}
