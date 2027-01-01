import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { setMemberNickname } from '../../servers/api/servers'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useProfileSaving, type ProfileEditing } from '../../settings/hooks/useProfileApply'
import { deleteMemberProfile, getMemberProfile, patchMemberProfile, resetMemberProfileImage, uploadMemberProfileImage } from '../api/memberProfiles'
import { effectiveUser, isOverridden, withMemberProfile, type MemberProfileField, type MemberProfileView } from '../lib/memberProfile'
import { serverNoteMusic, type NoteMusicTarget } from '../../noteMusic/lib/target'
import { applyMemberFields } from '../lib/memberProfileApply'
import { removeMemberProfile, resetServerField, type ServerResetDeps } from '../lib/memberProfileResets'

export interface MemberProfileEditing {
  editing: ProfileEditing
  view: MemberProfileView | null
  failed: boolean
  reload: () => void
  /** A música da nota deste servidor. */
  noteMusic: (text: string) => NoteMusicTarget
  /** "Voltar ao padrão" de um bloco. */
  resetField: (field: MemberProfileField) => Promise<string | null>
  /** "Apagar perfil deste servidor": o perfil e o apelido, se a pessoa pode. */
  removeProfile: () => Promise<string | null>
}

/** Mostra na hora, nas listas deste aparelho, o que acabou de ser salvo (o evento do servidor confirma depois). */
function showInMembers(serverId: string, view: MemberProfileView): void {
  const { user } = useAuthStore.getState()
  if (!user) return
  const { avatar_url, nameplate_url, avatar_decoration_url } = user
  const own = withMemberProfile({ avatar_url, nameplate_url, avatar_decoration_url, member_profile: view.has_profile ? view.profile : null })
  useServerMembersStore.getState().patchMember(serverId, view.user_id, { ...own, nickname: view.nickname })
}

/** O editor do meu perfil em um servidor (monte um por servidor, com `key`). */
export function useMemberProfileEditor(serverId: string): MemberProfileEditing {
  const sessionUser = useAuthStore((s) => s.user)
  const [view, setView] = useState<MemberProfileView | null>(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef<MemberProfileView | null>(null)
  const { saving, progress, run, pickThen } = useProfileSaving()

  const commit = useCallback(
    (next: MemberProfileView): void => {
      latest.current = next
      setView(next)
      showInMembers(serverId, next)
    },
    [serverId]
  )

  const reload = useCallback(() => {
    setFailed(false)
    getMemberProfile(serverId)
      .then(commit)
      .catch(() => setFailed(true))
  }, [serverId, commit])
  useEffect(reload, [reload])

  const user = useMemo(() => (sessionUser ? effectiveUser(sessionUser, view) : null), [sessionUser, view])
  const setNickname = async (nickname: string): Promise<string | null> => (await setMemberNickname(serverId, sessionUser?.id ?? '', nickname)).nickname
  const patch = (body: Record<string, unknown>): Promise<MemberProfileView> => patchMemberProfile(serverId, body)
  const send = (request: () => Promise<MemberProfileView>): Promise<string | null> => run(async () => commit(await request()))

  const resets: ServerResetDeps = {
    view: () => latest.current,
    patch,
    resetImage: (kind) => resetMemberProfileImage(serverId, kind),
    deleteProfile: () => deleteMemberProfile(serverId),
    setNickname
  }

  return {
    view,
    failed,
    reload,
    noteMusic: (text) => serverNoteMusic(text, { serverId, savedText: user?.status_text ?? '', hasOverride: isOverridden('status_text', view) }, commit),
    editing: {
      user,
      saving,
      progress,
      apply: (fields) => run(() => applyMemberFields(fields, { user: () => useAuthStore.getState().user, view: () => latest.current, patch, setNickname, commit })),
      pickImage: (kind) => pickThen(kind, async (file, onProgress) => commit(await uploadMemberProfileImage(serverId, kind, file, onProgress))),
      removeImage: (kind) => send(() => resetMemberProfileImage(serverId, kind)),
      setDecoration: (presetId) => send(() => patch({ avatar_decoration_id: presetId })),
      setNameplate: (mode) => send(() => patch({ nameplate_mode: mode }))
    },
    resetField: (field) => send(() => resetServerField(field, resets)),
    removeProfile: () => send(() => removeMemberProfile(resets))
  }
}
