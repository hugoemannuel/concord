import { useMemo, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { ServerMember } from '../api/members'
import { isEmptyOverwrite, isPrivateChannel, targetRows, withTriState, type OverwriteTargetRef, type TriState } from '../lib/channelPermissions'
import { editorSelection, memberCandidates, privateToggleWrites } from '../lib/overwriteEditor'
import { actionErrorMessage } from '../lib/permissionErrors'
import { everyoneRole, has, Perm, type ChannelKind, type ChannelOverwrite, type OverwriteTarget } from '../lib/permissions'
import type { ServerAccess } from '../lib/serverAccess'
import { serverDisplayName } from '../lib/serverNames'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'

const NONE: never[] = []

export interface OverwriteEditorSource {
  serverId: string
  kind: ChannelKind | 'category'
  errorMessage: string
  overwrites: ChannelOverwrite[] | undefined
  put: (overwrite: ChannelOverwrite) => Promise<unknown>
  remove: (type: OverwriteTarget, targetId: string) => Promise<unknown>
  /** Busca de novo depois de gravar. */
  refresh: () => Promise<unknown>
  access: ServerAccess
}

const nameIn = (members: ServerMember[]) => (id: string): string | undefined => {
  const m = members.find((x) => x.user_id === id)
  return m ? serverDisplayName(m, m) : undefined
}

/** O estado do editor de permissões (o OverwriteEditor do desktop sem a tela): alvo, rascunho e as gravações. */
export function useOverwriteEditor({ serverId, kind, errorMessage, overwrites, put, remove, refresh, access }: OverwriteEditorSource) {
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NONE)
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const meId = useAuthStore((s) => s.user?.id) ?? ''
  const [selected, setSelected] = useState<OverwriteTargetRef | null>(null)
  const [draft, setDraft] = useState<ChannelOverwrite | null>(null)
  const [adding, setAdding] = useState('')
  const [busy, setBusy] = useState(false)
  const everyone = everyoneRole(roles)
  const memberName = nameIn(members)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => targetRows(overwrites, roles, nameIn(members)), [overwrites, roles, members])
  const selection = editorSelection({ rows, overwrites, selected, draft, memberName })

  const run = async (action: () => Promise<unknown>, okMessage?: string): Promise<boolean> => {
    setBusy(true)
    try {
      await action()
      await refresh()
      if (okMessage) showToast(okMessage)
      return true
    } catch (err) {
      showToast(actionErrorMessage(err, errorMessage), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const togglePrivate = async (makePrivate: boolean): Promise<void> => {
    if (!everyone) return
    const alwaysSees = access.isOwner || has(access.perms, Perm.ADMINISTRATOR)
    const writes = privateToggleWrites({ overwrites, everyoneId: everyone.id, makePrivate, alwaysSees, meId, kind })
    await run(async () => {
      for (const write of writes) await put(write)
    })
  }
  const setState = (bit: number, state: TriState): void => {
    if (selection.current) setDraft(withTriState(selection.working, selection.current, bit, state))
  }
  const save = async (): Promise<void> => {
    if (!draft) return
    const action = isEmptyOverwrite(draft) ? () => remove(draft.target_type, draft.target_id) : () => put(draft)
    if (await run(action, 'Permissões salvas!')) setDraft(null)
  }
  const removeRules = async (): Promise<boolean> => {
    const current = selection.current
    if (!current) return false
    const ok = await run(() => remove(current.type, current.id), 'Regras removidas.')
    if (ok) discard()
    return ok
  }
  const select = (ref: OverwriteTargetRef): void => {
    setSelected(ref)
    setDraft(null)
  }
  const addTarget = (ref: OverwriteTargetRef): void => {
    setSelected(ref)
    setDraft({ target_type: ref.type, target_id: ref.id, allow: 0, deny: 0 })
    setAdding('')
  }
  /** Volta ao que está salvo e solta o alvo escolhido. */
  const discard = (): void => {
    setSelected(null)
    setDraft(null)
  }
  return {
    ...selection,
    busy,
    adding,
    setAdding,
    candidates: memberCandidates(members, overwrites, adding.trim().toLowerCase()),
    isPrivate: isPrivateChannel(overwrites, everyone?.id),
    nameOf: (ref: OverwriteTargetRef): string => selection.allRows.find((r) => r.type === ref.type && r.id === ref.id)?.name ?? '',
    togglePrivate,
    setState,
    save,
    removeRules,
    select,
    addTarget,
    discard
  }
}
