// Porte do desktop (frontend/src/renderer/src/features/admin/hooks/useUserEdit.ts).
import {
  changeUserDisplayName,
  changeUserEmail,
  changeUserUsername,
  cleanUserProfile,
  type ActionResult,
  type ProfileCleanItem,
  type UserDetail,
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
import { EDIT_TOAST, useEditRun } from './useEditRun'

export interface UserEditRunner {
  pending: UserEditKind | null
  changeUsername: (username: string, reason: string) => Promise<EditOutcome>
  changeDisplayName: (displayName: string, reason: string) => Promise<EditOutcome>
  changeEmail: (email: string, verified: boolean, revokeSessions: boolean, reason: string) => Promise<EditOutcome>
  cleanProfile: (items: ProfileCleanItem[], reason: string) => Promise<EditOutcome>
}

/** As quatro edições da conta; deu certo, `onDone` recebe o que mudou na linha da busca. */
export function useUserEdit(user: Pick<UserDetail, 'id' | 'email'>, onDone: (patch: Partial<UserRow>) => void): UserEditRunner {
  const { pending, run } = useEditRun<UserEditKind>()

  const exec = async (kind: UserEditKind, send: () => Promise<ActionResult>, rowPatch: Partial<UserRow>): Promise<EditOutcome> => {
    const outcome = await run(kind, () => performEdit(kind, send, EDIT_TOAST))
    if (outcome.ok) onDone(outcome.changed ? rowPatch : {})
    return outcome
  }

  return {
    pending,
    changeUsername: (username, reason) => {
      const body = usernamePayload(username, reason)
      return exec('alterar-username', () => changeUserUsername(user.id, body), { username: body.username })
    },
    changeDisplayName: (displayName, reason) => {
      const body = displayNamePayload(displayName, reason)
      return exec('alterar-nome', () => changeUserDisplayName(user.id, body), { display_name: body.display_name })
    },
    changeEmail: (email, verified, revokeSessions, reason) => {
      const body = emailPayload(email, verified, revokeSessions, reason)
      return exec('alterar-email', () => changeUserEmail(user.id, body), emailRowPatch(user.email, body.email, body.verificado))
    },
    cleanProfile: (items, reason) => {
      const body = cleanProfilePayload(items, reason)
      return exec('limpar-perfil', () => cleanUserProfile(user.id, body), cleanRowPatch(body.itens))
    }
  }
}
