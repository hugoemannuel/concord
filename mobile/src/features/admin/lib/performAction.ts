// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/performAction.ts): mantenha os dois iguais.
import type { ActionResult } from '../api/admin'
import { actionDoneMessage, actionErrorMessage, type UserActionKind } from './userActions'

/** O que a ação usa de fora: o pedido ao servidor e os toasts. */
export interface ActionDeps {
  send: (kind: UserActionKind, id: string, reason: string) => Promise<ActionResult>
  toast: Record<'success' | 'info' | 'error', (msg: string) => unknown>
}

/** Manda a ação, avisa com um toast e diz se deu certo (o modal fecha só então). */
export async function performAction(
  kind: UserActionKind,
  userId: string,
  reason: string,
  deps: ActionDeps
): Promise<boolean> {
  try {
    const { changed } = await deps.send(kind, userId, reason)
    deps.toast[changed ? 'success' : 'info'](actionDoneMessage(kind, changed))
    return true
  } catch (err) {
    deps.toast.error(actionErrorMessage(err))
    return false
  }
}
