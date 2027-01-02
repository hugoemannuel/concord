// Cópia adaptada do desktop (frontend/src/renderer/src/features/noteMusic/lib/target.ts).
import { commitMe } from '../../auth/store/accountActions'
import { patchMemberProfile } from '../../memberProfiles/api/memberProfiles'
import type { MemberProfileView } from '../../memberProfiles/lib/memberProfile'
import { setMyStatusText } from '../../profile/api/users'
import type { NoteScope } from '../../profile/lib/noteEditor'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { deleteNoteMusic, deleteServerNoteMusic, uploadNoteMusic, uploadServerNoteMusic } from '../api/noteMusic'
import type { CutClip } from './clipBridge'

/** De qual nota é a música: a global ou a de um servidor. */
export interface NoteMusicTarget {
  /** A nota como está na tela (com o que a pessoa já digitou). */
  text: string
  /** Salva o texto, se mudou, e a música. */
  save: (clip: CutClip, title: string, text: string) => Promise<void>
  /** Tira só a música: o texto fica. */
  remove: () => Promise<void>
}

export function globalNoteMusic(text: string, savedText: string): NoteMusicTarget {
  return {
    text,
    save: async (clip, title, next) => {
      if (next !== savedText) commitMe(await setMyStatusText(next))
      commitMe(await uploadNoteMusic(clip, title))
    },
    remove: async () => commitMe(await deleteNoteMusic())
  }
}

export interface ServerNote {
  serverId: string
  /** O texto salvo que aparece no servidor (o dele ou o global). */
  savedText: string
  /** Já existe uma nota só deste servidor. */
  hasOverride: boolean
}

/** Mostra na hora, na lista de membros deste aparelho, o perfil que a API devolveu. */
export function applyServerView(view: MemberProfileView): void {
  useServerMembersStore.getState().patchMember(view.server_id, view.user_id, { member_profile: view.has_profile ? view.profile : null })
}

export function serverNoteMusic(text: string, note: ServerNote, commit: (view: MemberProfileView) => void = applyServerView): NoteMusicTarget {
  const { serverId } = note
  return {
    text,
    save: async (clip, title, next) => {
      // A música é da nota do servidor: herdando a global, a daqui nasce com o mesmo texto.
      if (!note.hasOverride || next !== note.savedText) commit(await patchMemberProfile(serverId, { status_text: next }))
      commit(await uploadServerNoteMusic(serverId, clip, title))
    },
    remove: async () => commit(await deleteServerNoteMusic(serverId))
  }
}

/** O alvo do cartão, conforme o que ele mostra: o perfil global ou o do servidor. */
export function noteMusicTarget(scope: NoteScope, text: string, savedText: string): NoteMusicTarget {
  if (scope.kind === 'global') return globalNoteMusic(text, savedText)
  return serverNoteMusic(text, { serverId: scope.serverId, savedText, hasOverride: scope.hasOverride })
}
