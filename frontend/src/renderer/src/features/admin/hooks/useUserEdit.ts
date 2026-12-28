import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import {
  changeUserDisplayName,
  changeUserEmail,
  changeUserUsername,
  cleanUserProfile,
  type ActionResult,
  type ProfileCleanItem,
  type UserRow
} from '../api/admin'
import {
  cleanProfilePayload,
  cleanRowPatch,
  displayNamePayload,
  emailPayload,
  emailRowPatch,
  performEdit,
  usernamePayload,
  type EditOutcome,
  type UserEditKind
} from '../lib/userModeration'

const SKIPPED: EditOutcome = { ok: false, changed: false, error: null }

function notifyIfOk(
  outcome: EditOutcome,
  rowPatch: Partial<UserRow>,
  onDone: (patch: Partial<UserRow>) => void
): void {
  if (outcome.ok) onDone(outcome.changed ? rowPatch : {})
}

export interface UserEditRunner {
  pending: UserEditKind | null
  changeUsername: (username: string, reason: string) => Promise<EditOutcome>
  changeDisplayName: (displayName: string, reason: string) => Promise<EditOutcome>
  changeEmail: (
    email: string,
    verified: boolean,
    revokeSessions: boolean,
    reason: string
  ) => Promise<EditOutcome>
  cleanProfile: (items: ProfileCleanItem[], reason: string) => Promise<EditOutcome>
}

/**
 * Executa as 4 ações de moderação/edição de conta com estado `pending`, toast
 * e callback `onDone(patch)` para recarregar o detalhe e atualizar a lista.
 */
export function useUserEdit(
  userId: string,
  currentEmail: string,
  onDone: (patch: Partial<UserRow>) => void
): UserEditRunner {
  const [pending, setPending] = useState<UserEditKind | null>(null)

  const exec = async (
    kind: UserEditKind,
    send: () => Promise<ActionResult>,
    rowPatch: Partial<UserRow>
  ): Promise<EditOutcome> => {
    if (pending !== null) return SKIPPED
    setPending(kind)
    const outcome = await performEdit(kind, send, showToast)
    setPending(null)
    notifyIfOk(outcome, rowPatch, onDone)
    return outcome
  }

  return {
    pending,
    changeUsername: (username, reason) => {
      const body = usernamePayload(username, reason)
      return exec('alterar-username', () => changeUserUsername(userId, body), {
        username: body.username
      })
    },
    changeDisplayName: (displayName, reason) => {
      const body = displayNamePayload(displayName, reason)
      return exec('alterar-nome', () => changeUserDisplayName(userId, body), {
        display_name: body.display_name
      })
    },
    changeEmail: (email, verified, revokeSessions, reason) => {
      const body = emailPayload(email, verified, revokeSessions, reason)
      return exec(
        'alterar-email',
        () => changeUserEmail(userId, body),
        emailRowPatch(currentEmail, body.email, body.verificado)
      )
    },
    cleanProfile: (items, reason) => {
      const body = cleanProfilePayload(items, reason)
      return exec('limpar-perfil', () => cleanUserProfile(userId, body), cleanRowPatch(body.itens))
    }
  }
}
