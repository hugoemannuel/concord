import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { runUserAction } from '../api/admin'
import { actionDoneMessage, actionErrorMessage, type UserActionKind } from '../lib/userActions'

/**
 * Roda uma ação do painel na conta, avisa com um toast e chama `onDone` (para
 * recarregar o detalhe). Devolve se deu certo (o modal fecha só então).
 */
export function useUserAction(
  userId: string,
  onDone: () => void
): {
  pending: UserActionKind | null
  run: (kind: UserActionKind, reason?: string) => Promise<boolean>
} {
  const [pending, setPending] = useState<UserActionKind | null>(null)
  const run = async (kind: UserActionKind, reason = ''): Promise<boolean> => {
    setPending(kind)
    try {
      const { changed } = await runUserAction(kind, userId, reason)
      showToast[changed ? 'success' : 'info'](actionDoneMessage(kind, changed))
      onDone()
      return true
    } catch (err) {
      showToast.error(actionErrorMessage(err))
      return false
    } finally {
      setPending(null)
    }
  }
  return { pending, run }
}
