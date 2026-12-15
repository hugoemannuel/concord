import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { runUserAction } from '../api/admin'
import { performAction, type ActionDeps } from '../lib/performAction'
import type { UserActionKind } from '../lib/userActions'

const DEPS: ActionDeps = { send: runUserAction, toast: showToast }

/**
 * Roda uma ação do painel na conta (lib/performAction) e, se deu certo, chama
 * `onDone` com a ação (para recarregar o detalhe e corrigir a linha da busca).
 * Uma ação por vez: com outra no ar, não roda.
 */
export function useUserAction(
  userId: string,
  onDone: (kind: UserActionKind) => void
): {
  pending: UserActionKind | null
  run: (kind: UserActionKind, reason?: string) => Promise<boolean>
} {
  const [pending, setPending] = useState<UserActionKind | null>(null)
  const run = async (kind: UserActionKind, reason = ''): Promise<boolean> => {
    if (pending !== null) return false
    setPending(kind)
    const ok = await performAction(kind, userId, reason, DEPS)
    setPending(null)
    if (ok) onDone(kind)
    return ok
  }
  return { pending, run }
}
