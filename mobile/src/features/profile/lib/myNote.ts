import { showToast } from '../../../shared/store/toastStore'
import { commitMe } from '../../auth/store/accountActions'
import { patchMemberProfile } from '../../memberProfiles/api/memberProfiles'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { setMyStatusText } from '../api/users'
import type { NoteScope } from './noteEditor'

const SAVE_ERROR = 'Não foi possível salvar a nota.'

/** Salva a nota no escopo atual (global ou servidor). Devolve false se falhar. */
export async function saveMyNote(text: string, scope: NoteScope = { kind: 'global' }): Promise<boolean> {
  const clean = text.trim()
  try {
    if (scope.kind === 'server') {
      const view = await patchMemberProfile(scope.serverId, { status_text: clean })
      useServerMembersStore.getState().patchMember(scope.serverId, view.user_id, {
        member_profile: view.has_profile ? view.profile : null
      })
      return true
    }
    commitMe(await setMyStatusText(clean))
    return true
  } catch {
    showToast(SAVE_ERROR, 'error')
    return false
  }
}

/** Remove a sobrescrita da nota no servidor e volta a herdar a nota global. */
export async function resetMyServerNote(serverId: string): Promise<boolean> {
  try {
    const view = await patchMemberProfile(serverId, { status_text: null })
    useServerMembersStore.getState().patchMember(serverId, view.user_id, {
      member_profile: view.has_profile ? view.profile : null
    })
    return true
  } catch {
    showToast(SAVE_ERROR, 'error')
    return false
  }
}
